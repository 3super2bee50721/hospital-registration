package com.hospital.controller;

import com.hospital.common.Result;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;
import java.util.Random;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

@RestController
@RequestMapping("/captcha")
@CrossOrigin(origins = "*", maxAge = 3600)
public class CaptchaController {

    @Autowired
    private StringRedisTemplate redisTemplate;

    private static final int SLIDER_SIZE = 280;

    @PostMapping("/create")
    public Result<Map<String, Object>> createCaptcha() {
        String captchaId = UUID.randomUUID().toString().replace("-", "");
        Random random = new Random();
        // 🔥 改为 30~250 之间的随机位置（覆盖整个轨道）
        int sliderX = 30 + random.nextInt(220);  // 30 ~ 250

        String key = "CAPTCHA:" + captchaId;
        redisTemplate.opsForValue().set(key, String.valueOf(sliderX), 5, TimeUnit.MINUTES);

        Map<String, Object> data = new HashMap<>();
        data.put("captchaId", captchaId);
        data.put("sliderX", sliderX);
        data.put("bgWidth", 280);

        return Result.success(data);
    }

    @PostMapping("/verify")
    public Result<Boolean> verifyCaptcha(@RequestBody Map<String, String> params) {
        String captchaId = params.get("captchaId");
        String percentStr = params.get("percent");

        if (captchaId == null || percentStr == null) {
            return Result.error("参数错误");
        }

        String key = "CAPTCHA:" + captchaId;
        String savedX = redisTemplate.opsForValue().get(key);

        if (savedX == null) {
            return Result.error("验证码已过期，请重新获取");
        }

        try {
            int saved = Integer.parseInt(savedX);
            double percent = Double.parseDouble(percentStr);
            int clientX = (int) Math.round(percent * 280);

            int diff = Math.abs(saved - clientX);
            boolean passed = diff <= 20;

            System.out.println("=== 验证详情 ===");
            System.out.println("saved(目标位置): " + saved);
            System.out.println("clientX(用户位置): " + clientX);
            System.out.println("diff(差值): " + diff);
            System.out.println("passed(是否通过): " + passed);

            redisTemplate.delete(key);

            // 🔥 确保返回布尔值
            return Result.success(passed);
        } catch (NumberFormatException e) {
            return Result.error("参数格式错误");
        }
    }
}