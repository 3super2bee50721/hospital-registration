package com.hospital.controller;

import com.hospital.common.Result;
import com.hospital.dto.AvailableNumberDTO;
import com.hospital.dto.RegisterRequest;
import com.hospital.dto.RegisterResponse;
import com.hospital.entity.ScheduleDetail;
import com.hospital.service.RegisterService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import javax.validation.Valid;
import java.util.List;

@RestController
@RequestMapping("/register")
@Slf4j
@CrossOrigin(origins = "*", maxAge = 3600)
public class RegisterController {

    @Autowired
    private RegisterService registerService;

    @GetMapping("/available")
    public Result<List<AvailableNumberDTO>> getAvailableNumbers(
            @RequestParam Long doctorId,
            @RequestParam String date) {
        List<AvailableNumberDTO> numbers = registerService.getAvailableNumbers(doctorId, date);
        return Result.success(numbers);
    }

    @PostMapping("/lock")
    public Result<RegisterResponse> lockNumber(@Valid @RequestBody RegisterRequest request) {
        RegisterResponse response = registerService.lockNumber(request);
        return Result.success(response);
    }

    @GetMapping("/records")
    public Result<List<ScheduleDetail>> getRecords(@RequestParam Long userId) {
        List<ScheduleDetail> records = registerService.getRecordsByUserId(userId);
        return Result.success(records);
    }

    @GetMapping("/detail/{detailId}")
    public Result<ScheduleDetail> getDetail(@PathVariable Long detailId) {
        ScheduleDetail detail = registerService.getDetailById(detailId);
        return Result.success(detail);
    }

    @PostMapping("/pay")
    public Result<String> pay(@RequestParam Long detailId, @RequestParam Long userId) {
        boolean success = registerService.pay(detailId, userId);
        return success ? Result.success("支付成功！") : Result.error("支付失败");
    }

    @PostMapping("/cancel")
    public Result<String> cancelRegister(@RequestParam Long detailId,
                                         @RequestParam Long userId) {
        boolean success = registerService.cancelRegister(detailId, userId);
        return success ? Result.success("取消成功") : Result.error("取消失败");
    }
}