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
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.Comparator;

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
    private static final String REDIS_KEY_COOLDOWN = "REGISTER:COOLDOWN:";
    private static final String REDIS_KEY_CANCEL_COUNT = "REGISTER:CANCEL_COUNT:";
    private static final int LOCK_EXPIRE_MINUTES = 15;

    @Override
    public List<AvailableNumberDTO> getAvailableNumbers(Long doctorId, String dateStr) {
        String cacheKey = REDIS_KEY_AVAILABLE + doctorId + ":" + dateStr;

        // 从缓存读取对象列表
        String cachedJson = (String) redisTemplate.opsForValue().get(cacheKey);
        if (cachedJson != null) {
            try {
                return JSON.parseArray(cachedJson, AvailableNumberDTO.class);
            } catch (Exception e) {
                log.warn("缓存解析失败", e);
            }
        }

        LocalDate date = LocalDate.parse(dateStr, DateTimeFormatter.ofPattern("yyyy-MM-dd"));
        List<Schedule> scheduleList = scheduleMapper.selectList(
                new LambdaQueryWrapper<Schedule>()
                        .eq(Schedule::getDoctorId, doctorId)
                        .eq(Schedule::getWorkDate, date)
        );
        if (scheduleList.isEmpty()) {
            return Collections.emptyList();
        }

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
                        detail.getId(),          // detailId
                        schedule.getId(),        // scheduleId
                        detail.getNumber(),      // number
                        schedule.getTimeType(),  // timeType
                        timeLabel,               // timeLabel
                        detail.getStatus()       // status
                ));
            }
        }

        // 排序：按号序
        result.sort(Comparator.comparing(AvailableNumberDTO::getNumber));

        if (!result.isEmpty()) {
            redisTemplate.opsForValue().set(cacheKey, JSON.toJSONString(result), 30, TimeUnit.SECONDS);
        }

        return result;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public RegisterResponse lockNumber(RegisterRequest request) {
        Long detailId = request.getDetailId();
        Long userId = request.getUserId();

        // 1. 检查用户是否存在
        User user = userMapper.selectById(userId);
        if (user == null) {
            throw new BusinessException("用户不存在");
        }

        // 2. 检查用户是否已有未支付的订单
        String userLockKey = REDIS_KEY_USER_LOCK + userId;
        if (Boolean.TRUE.equals(redisTemplate.hasKey(userLockKey))) {
            throw new BusinessException("您已有未支付的订单，请先完成支付或取消");
        }

        // 3. 检查号源状态
        ScheduleDetail detail = detailMapper.selectById(detailId);
        if (detail == null) {
            throw new BusinessException("号源不存在");
        }
        if (detail.getStatus() != 0) {
            throw new BusinessException("号源已被占用，请重新选择");
        }

        // 4. 分布式锁 + 乐观锁锁定号源（状态改为1，待支付）
        RLock lock = redissonClient.getLock("REGISTER_LOCK_" + detailId);
        try {
            if (!lock.tryLock(5, 30, TimeUnit.SECONDS)) {
                throw new BusinessException("系统繁忙，请稍后重试");
            }

            // 二次确认
            ScheduleDetail current = detailMapper.selectById(detailId);
            if (current.getStatus() != 0) {
                throw new BusinessException("号源已被占用，请重新选择");
            }

            // 更新为锁定状态（待支付）
            LambdaUpdateWrapper<ScheduleDetail> updateWrapper = new LambdaUpdateWrapper<>();
            updateWrapper.eq(ScheduleDetail::getId, detailId)
                    .eq(ScheduleDetail::getVersion, current.getVersion())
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

            // 记录用户锁定状态
            redisTemplate.opsForValue().set(userLockKey, detailId.toString(), LOCK_EXPIRE_MINUTES, TimeUnit.MINUTES);

            // 清除缓存
            clearCache(detail.getScheduleId());

            RegisterResponse response = new RegisterResponse();
            response.setDetailId(detailId);
            response.setOrderNo("ORD" + System.currentTimeMillis());
            response.setExpireTime(LocalDateTime.now().plusMinutes(LOCK_EXPIRE_MINUTES));
            response.setAmount(getRegisterPrice(detail.getScheduleId()));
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
            throw new BusinessException("当前状态无法支付");
        }
        if (detail.getLockTime().plusMinutes(LOCK_EXPIRE_MINUTES).isBefore(LocalDateTime.now())) {
            throw new BusinessException("订单已过期，请重新挂号");
        }

        // 更新为已支付（状态2）
        LambdaUpdateWrapper<ScheduleDetail> updateWrapper = new LambdaUpdateWrapper<>();
        updateWrapper.eq(ScheduleDetail::getId, detailId)
                .eq(ScheduleDetail::getVersion, detail.getVersion())
                .set(ScheduleDetail::getStatus, 2)
                .set(ScheduleDetail::getPayTime, LocalDateTime.now())
                .set(ScheduleDetail::getLockTime, null);

        int rows = detailMapper.update(null, updateWrapper);
        if (rows > 0) {
            clearCache(detail.getScheduleId());
            String userLockKey = REDIS_KEY_USER_LOCK + detail.getUserId();
            redisTemplate.delete(userLockKey);
            log.info("支付成功，detailId: {}, transactionId: {}", detailId, transactionId);
            return true;
        }
        return false;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public boolean cancelRegister(Long detailId, Long userId) {
        // 冷却期检查
        String coolDownKey = REDIS_KEY_COOLDOWN + detailId;
        if (Boolean.TRUE.equals(redisTemplate.hasKey(coolDownKey))) {
            throw new BusinessException("该号源刚被取消，请5分钟后再试");
        }

        // 24小时取消次数限制
        String cancelCountKey = REDIS_KEY_CANCEL_COUNT + userId + ":" + LocalDate.now().toString();
        Long cancelCount = redisTemplate.opsForValue().increment(cancelCountKey);
        if (cancelCount != null && cancelCount > 3) {
            throw new BusinessException("今日取消次数已达上限（3次），请明日再试");
        }
        redisTemplate.expire(cancelCountKey, 1, TimeUnit.DAYS);

        ScheduleDetail detail = detailMapper.selectById(detailId);
        if (detail == null) {
            throw new BusinessException("挂号记录不存在");
        }
        if (detail.getStatus() != 1 && detail.getStatus() != 2) {
            throw new BusinessException("当前状态无法取消");
        }
        if (!detail.getUserId().equals(userId)) {
            throw new BusinessException("无权限取消该挂号");
        }

        // 计算手续费（已支付的才扣）
        int fee = 0;
        if (detail.getStatus() == 2) {
            int price = getRegisterPrice(detail.getScheduleId());
            fee = (int) (price * 0.1);
            log.info("取消挂号 {}，扣除手续费 {}", detailId, fee);
        }

        // 释放号源
        LambdaUpdateWrapper<ScheduleDetail> updateWrapper = new LambdaUpdateWrapper<>();
        updateWrapper.eq(ScheduleDetail::getId, detailId)
                .eq(ScheduleDetail::getVersion, detail.getVersion())
                .set(ScheduleDetail::getStatus, 0)
                .set(ScheduleDetail::getUserId, null)
                .set(ScheduleDetail::getPatientName, null)
                .set(ScheduleDetail::getPatientPhone, null)
                .set(ScheduleDetail::getPatientIdCard, null)
                .set(ScheduleDetail::getLockTime, null)
                .set(ScheduleDetail::getPayTime, null);

        int rows = detailMapper.update(null, updateWrapper);
        if (rows > 0) {
            clearCache(detail.getScheduleId());
            // 设置冷却期（5分钟）
            redisTemplate.opsForValue().set(coolDownKey, "1", 5, TimeUnit.MINUTES);
            String userLockKey = REDIS_KEY_USER_LOCK + userId;
            redisTemplate.delete(userLockKey);
            return true;
        }
        return false;
    }

    @Override
    @Transactional
    @Scheduled(cron = "0 */1 * * * ?")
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
                    log.info("自动取消超时订单，detailId: {}", detail.getId());
                }
            } catch (Exception e) {
                log.error("自动取消失败", e);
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