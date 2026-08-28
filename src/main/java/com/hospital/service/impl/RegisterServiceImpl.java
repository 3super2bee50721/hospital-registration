package com.hospital.service.impl;

import com.alibaba.fastjson.JSON;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.hospital.dto.AvailableNumberDTO;
import com.hospital.dto.RegisterRequest;
import com.hospital.dto.RegisterResponse;
import com.hospital.entity.Schedule;
import com.hospital.entity.ScheduleDetail;
import com.hospital.entity.User;
import com.hospital.exception.BusinessException;
import com.hospital.mapper.ScheduleDetailMapper;
import com.hospital.mapper.ScheduleMapper;
import com.hospital.mapper.UserMapper;
import com.hospital.service.RegisterService;
import lombok.extern.slf4j.Slf4j;
import org.redisson.api.RLock;
import org.redisson.api.RedissonClient;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

@Service
@Slf4j
public class RegisterServiceImpl implements RegisterService {

    @Autowired
    private ScheduleDetailMapper detailMapper;

    @Autowired
    private ScheduleMapper scheduleMapper;

    @Autowired
    private UserMapper userMapper;

    @Autowired
    private RedissonClient redissonClient;

    @Autowired
    private StringRedisTemplate redisTemplate;

    private static final String REDIS_KEY_AVAILABLE = "REGISTER:AVAILABLE:";
    private static final String REDIS_KEY_USER_LOCK = "REGISTER:USER_LOCK:";
    private static final int LOCK_EXPIRE_MINUTES = 15;

    @Override
    public List<AvailableNumberDTO> getAvailableNumbers(Long doctorId, String dateStr) {
        String cacheKey = REDIS_KEY_AVAILABLE + doctorId + ":" + dateStr;

        // 1. 从缓存获取
        String cachedJson = (String) redisTemplate.opsForValue().get(cacheKey);
        if (cachedJson != null) {
            try {
                List<AvailableNumberDTO> cachedList = JSON.parseArray(cachedJson, AvailableNumberDTO.class);
                if (!cachedList.isEmpty()) {
                    return cachedList;
                }
            } catch (Exception e) {
                log.warn("解析缓存失败", e);
            }
        }

        LocalDate date = LocalDate.parse(dateStr, DateTimeFormatter.ofPattern("yyyy-MM-dd"));

        // 2. 查询该医生当天的所有排班
        List<Schedule> scheduleList = scheduleMapper.selectList(
                new LambdaQueryWrapper<Schedule>()
                        .eq(Schedule::getDoctorId, doctorId)
                        .eq(Schedule::getWorkDate, date)
        );

        if (scheduleList.isEmpty()) {
            return Collections.emptyList();
        }

        // 3. 收集所有空闲号源
        List<AvailableNumberDTO> result = new ArrayList<>();
        for (Schedule schedule : scheduleList) {
            List<ScheduleDetail> details = detailMapper.selectList(
                    new LambdaQueryWrapper<ScheduleDetail>()
                            .eq(ScheduleDetail::getScheduleId, schedule.getId())
                            .eq(ScheduleDetail::getStatus, 0)
            );
            String timeLabel = schedule.getTimeType() == 1 ? "上午" : "下午";
            for (ScheduleDetail detail : details) {
                result.add(new AvailableNumberDTO(
                        detail.getId(),
                        schedule.getId(),
                        detail.getNumber(),
                        schedule.getTimeType(),
                        timeLabel,
                        detail.getStatus()
                ));
            }
        }

        // 4. 写入缓存
        if (!result.isEmpty()) {
            String jsonStr = JSON.toJSONString(result);
            redisTemplate.opsForValue().set(cacheKey, jsonStr, 30, TimeUnit.SECONDS);
        }

        return result;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public RegisterResponse lockNumber(RegisterRequest request) {
        Long detailId = request.getDetailId();
        Long userId = request.getUserId();

        User user = userMapper.selectById(userId);
        if (user == null) {
            throw new BusinessException("用户不存在");
        }

        String userLockKey = REDIS_KEY_USER_LOCK + userId;
        if (Boolean.TRUE.equals(redisTemplate.hasKey(userLockKey))) {
            throw new BusinessException("您已有未支付的挂号，请先支付或取消");
        }

        RLock lock = redissonClient.getLock("REGISTER_LOCK_" + detailId);
        try {
            if (!lock.tryLock(5, 30, TimeUnit.SECONDS)) {
                throw new BusinessException("系统繁忙，请稍后重试");
            }

            ScheduleDetail detail = detailMapper.selectById(detailId);
            if (detail == null) {
                throw new BusinessException("号源不存在");
            }
            if (detail.getStatus() != 0) {
                throw new BusinessException("号源已被抢走");
            }

            // 使用乐观锁更新
            LambdaUpdateWrapper<ScheduleDetail> updateWrapper = new LambdaUpdateWrapper<>();
            updateWrapper.eq(ScheduleDetail::getId, detailId)
                    .eq(ScheduleDetail::getVersion, detail.getVersion())
                    .set(ScheduleDetail::getStatus, 1)
                    .set(ScheduleDetail::getUserId, userId)
                    .set(ScheduleDetail::getPatientName, request.getPatientName())
                    .set(ScheduleDetail::getPatientPhone, request.getPatientPhone())
                    .set(ScheduleDetail::getPatientIdCard, request.getPatientIdCard())
                    .set(ScheduleDetail::getLockTime, LocalDateTime.now());

            int rows = detailMapper.update(null, updateWrapper);
            if (rows == 0) {
                throw new BusinessException("号源已被抢走，请重新选择");
            }

            // 记录用户锁定
            redisTemplate.opsForValue().set(userLockKey, detailId.toString(), LOCK_EXPIRE_MINUTES, TimeUnit.MINUTES);

            // 清除缓存
            clearCache(detail.getScheduleId());

            RegisterResponse response = new RegisterResponse();
            response.setDetailId(detailId);
            response.setOrderNo("ORD" + System.currentTimeMillis());
            response.setExpireTime(LocalDateTime.now().plusMinutes(LOCK_EXPIRE_MINUTES));
            response.setAmount(getRegisterPrice(detail.getScheduleId()));

            log.info("用户 {} 锁定号源 {} 成功", userId, detailId);
            return response;

        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new BusinessException("系统异常");
        } finally {
            if (lock.isHeldByCurrentThread()) {
                lock.unlock();
            }
        }
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public boolean paySuccess(Long detailId, String transactionId) {
        ScheduleDetail detail = detailMapper.selectById(detailId);
        if (detail == null) {
            throw new BusinessException("挂号记录不存在");
        }
        if (detail.getStatus() != 1) {
            throw new BusinessException("状态异常，无法支付");
        }
        if (detail.getLockTime().plusMinutes(LOCK_EXPIRE_MINUTES).isBefore(LocalDateTime.now())) {
            throw new BusinessException("挂号已过期");
        }

        LambdaUpdateWrapper<ScheduleDetail> updateWrapper = new LambdaUpdateWrapper<>();
        updateWrapper.eq(ScheduleDetail::getId, detailId)
                .eq(ScheduleDetail::getVersion, detail.getVersion())
                .set(ScheduleDetail::getStatus, 2)
                .set(ScheduleDetail::getPayTime, LocalDateTime.now());

        int rows = detailMapper.update(null, updateWrapper);
        if (rows > 0) {
            clearCache(detail.getScheduleId());
            String userLockKey = REDIS_KEY_USER_LOCK + detail.getUserId();
            redisTemplate.delete(userLockKey);
            return true;
        }
        return false;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public boolean cancelRegister(Long detailId, Long userId) {
        ScheduleDetail detail = detailMapper.selectById(detailId);
        if (detail == null) {
            throw new BusinessException("挂号记录不存在");
        }
        if (detail.getStatus() != 1 && detail.getStatus() != 2) {
            throw new BusinessException("当前状态无法取消");
        }
        if (!detail.getUserId().equals(userId)) {
            throw new BusinessException("无权限取消");
        }

        LambdaUpdateWrapper<ScheduleDetail> updateWrapper = new LambdaUpdateWrapper<>();
        updateWrapper.eq(ScheduleDetail::getId, detailId)
                .eq(ScheduleDetail::getVersion, detail.getVersion())
                .set(ScheduleDetail::getStatus, 0)
                .set(ScheduleDetail::getUserId, null)
                .set(ScheduleDetail::getPatientName, null)
                .set(ScheduleDetail::getPatientPhone, null)
                .set(ScheduleDetail::getPatientIdCard, null)
                .set(ScheduleDetail::getLockTime, null);

        int rows = detailMapper.update(null, updateWrapper);
        if (rows > 0) {
            clearCache(detail.getScheduleId());
            String userLockKey = REDIS_KEY_USER_LOCK + userId;
            redisTemplate.delete(userLockKey);
            return true;
        }
        return false;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void autoCancelExpiredRegister() {
        LocalDateTime expireTime = LocalDateTime.now().minusMinutes(LOCK_EXPIRE_MINUTES);
        List<ScheduleDetail> expiredList = detailMapper.selectList(
                new LambdaQueryWrapper<ScheduleDetail>()
                        .eq(ScheduleDetail::getStatus, 1)
                        .lt(ScheduleDetail::getLockTime, expireTime)
        );

        for (ScheduleDetail detail : expiredList) {
            try {
                LambdaUpdateWrapper<ScheduleDetail> updateWrapper = new LambdaUpdateWrapper<>();
                updateWrapper.eq(ScheduleDetail::getId, detail.getId())
                        .eq(ScheduleDetail::getVersion, detail.getVersion())
                        .set(ScheduleDetail::getStatus, 0)
                        .set(ScheduleDetail::getUserId, null)
                        .set(ScheduleDetail::getPatientName, null)
                        .set(ScheduleDetail::getPatientPhone, null)
                        .set(ScheduleDetail::getPatientIdCard, null)
                        .set(ScheduleDetail::getLockTime, null);

                int rows = detailMapper.update(null, updateWrapper);
                if (rows > 0) {
                    clearCache(detail.getScheduleId());
                    String userLockKey = REDIS_KEY_USER_LOCK + detail.getUserId();
                    redisTemplate.delete(userLockKey);
                    log.info("自动取消超时挂号，detailId: {}", detail.getId());
                }
            } catch (Exception e) {
                log.error("自动取消挂号失败", e);
            }
        }
    }

    @Override
    public List<ScheduleDetail> getRecordsByUserId(Long userId) {
        return detailMapper.selectList(
                new LambdaQueryWrapper<ScheduleDetail>()
                        .eq(ScheduleDetail::getUserId, userId)
                        .orderByDesc(ScheduleDetail::getCreateTime)
        );
    }

    @Override
    public ScheduleDetail getDetailById(Long detailId) {
        return detailMapper.selectById(detailId);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public boolean pay(Long detailId, Long userId) {
        ScheduleDetail detail = detailMapper.selectById(detailId);
        if (detail == null) {
            throw new BusinessException("挂号记录不存在");
        }
        if (!detail.getUserId().equals(userId)) {
            throw new BusinessException("无权限操作");
        }
        if (detail.getStatus() != 1) {
            throw new BusinessException("当前状态无法支付");
        }
        if (detail.getLockTime().plusMinutes(LOCK_EXPIRE_MINUTES).isBefore(LocalDateTime.now())) {
            throw new BusinessException("挂号已过期，请重新挂号");
        }

        LambdaUpdateWrapper<ScheduleDetail> updateWrapper = new LambdaUpdateWrapper<>();
        updateWrapper.eq(ScheduleDetail::getId, detailId)
                .eq(ScheduleDetail::getVersion, detail.getVersion())
                .set(ScheduleDetail::getStatus, 2)
                .set(ScheduleDetail::getPayTime, LocalDateTime.now());

        int rows = detailMapper.update(null, updateWrapper);
        if (rows > 0) {
            clearCache(detail.getScheduleId());
            String userLockKey = REDIS_KEY_USER_LOCK + userId;
            redisTemplate.delete(userLockKey);
            log.info("用户 {} 支付成功，detailId: {}", userId, detailId);
            return true;
        }
        return false;
    }

    private void clearCache(Long scheduleId) {
        Schedule schedule = scheduleMapper.selectById(scheduleId);
        if (schedule != null) {
            String dateStr = schedule.getWorkDate().format(DateTimeFormatter.ofPattern("yyyy-MM-dd"));
            String cacheKey = REDIS_KEY_AVAILABLE + schedule.getDoctorId() + ":" + dateStr;
            redisTemplate.delete(cacheKey);
        }
    }

    private Integer getRegisterPrice(Long scheduleId) {
        Schedule schedule = scheduleMapper.selectById(scheduleId);
        return schedule != null ? schedule.getPrice() : 0;
    }
}