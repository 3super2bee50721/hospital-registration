package com.hospital.controller;

import com.hospital.common.Result;
import com.hospital.dto.AvailableNumberDTO;
import com.hospital.dto.RegisterRequest;
import com.hospital.dto.RegisterResponse;
import com.hospital.entity.ScheduleDetail;
import com.hospital.exception.BusinessException;
import com.hospital.service.RegisterService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.web.bind.annotation.*;

import javax.servlet.http.HttpServletRequest;
import javax.validation.Valid;
import java.util.List;
import java.util.concurrent.TimeUnit;

@RestController
@RequestMapping("/register")
@Slf4j
@CrossOrigin(origins = "*", maxAge = 3600)
public class RegisterController {

    @Autowired
    private RegisterService registerService;
    @Autowired
    private StringRedisTemplate redisTemplate;

    private static final String REDIS_KEY_IP_LIMIT = "REGISTER:IP_LIMIT:";

    @GetMapping("/available")
    public Result<List<AvailableNumberDTO>> getAvailableNumbers(
            @RequestParam Long doctorId,
            @RequestParam String date) {
        List<AvailableNumberDTO> numbers = registerService.getAvailableNumbers(doctorId, date);
        return Result.success(numbers);
    }

    /**
     * 第一步：锁定号源（创建订单）
     */
    @PostMapping("/lock")
    public Result<RegisterResponse> lockNumber(
            @Valid @RequestBody RegisterRequest request,
            HttpServletRequest httpRequest) {

        // IP频率限制
        checkIpLimit(httpRequest);

        RegisterResponse response = registerService.lockNumber(request);
        return Result.success(response);
    }

    /**
     * 第二步：支付成功（确认挂号）
     */
    @PostMapping("/pay")
    public Result<String> pay(
            @RequestParam Long detailId,
            @RequestParam Long userId,
            @RequestParam String transactionId,
            HttpServletRequest httpRequest) {

        // IP频率限制
        checkIpLimit(httpRequest);

        boolean success = registerService.paySuccess(detailId, transactionId);
        return success ? Result.success("支付成功，挂号已完成！") : Result.error("支付失败");
    }

    @PostMapping("/cancel")
    public Result<String> cancelRegister(
            @RequestParam Long detailId,
            @RequestParam Long userId,
            HttpServletRequest httpRequest) {

        checkIpLimit(httpRequest);

        boolean success = registerService.cancelRegister(detailId, userId);
        return success ? Result.success("取消成功，将扣除10%手续费") : Result.error("取消失败");
    }

    @GetMapping("/records")
    public Result<List<ScheduleDetail>> getRecords(@RequestParam Long userId) {
        return Result.success(registerService.getRecordsByUserId(userId));
    }

    @GetMapping("/detail/{detailId}")
    public Result<ScheduleDetail> getDetail(@PathVariable Long detailId) {
        return Result.success(registerService.getDetailById(detailId));
    }

    private void checkIpLimit(HttpServletRequest request) {
        String clientIp = getClientIp(request);
        String ipKey = REDIS_KEY_IP_LIMIT + clientIp;
        Long count = redisTemplate.opsForValue().increment(ipKey);
        if (count != null && count > 5) {
            throw new BusinessException("操作过于频繁，请稍后再试");
        }
        redisTemplate.expire(ipKey, 1, TimeUnit.MINUTES);
    }

    private String getClientIp(HttpServletRequest request) {
        String ip = request.getHeader("X-Forwarded-For");
        if (ip == null || ip.isEmpty() || "unknown".equalsIgnoreCase(ip)) {
            ip = request.getHeader("Proxy-Client-IP");
        }
        if (ip == null || ip.isEmpty() || "unknown".equalsIgnoreCase(ip)) {
            ip = request.getHeader("WL-Proxy-Client-IP");
        }
        if (ip == null || ip.isEmpty() || "unknown".equalsIgnoreCase(ip)) {
            ip = request.getRemoteAddr();
        }
        if (ip != null && ip.contains(",")) {
            ip = ip.split(",")[0].trim();
        }
        return ip;
    }
}