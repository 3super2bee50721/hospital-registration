package com.hospital.service;

import com.hospital.dto.AvailableNumberDTO;
import com.hospital.dto.RegisterRequest;
import com.hospital.dto.RegisterResponse;
import com.hospital.entity.ScheduleDetail;

import java.util.List;

public interface RegisterService {

    /**
     * 获取医生某天的可用号源（返回对象列表，包含detailId、时段等信息）
     */
    List<AvailableNumberDTO> getAvailableNumbers(Long doctorId, String date);

    RegisterResponse lockNumber(RegisterRequest request);

    boolean paySuccess(Long detailId, String transactionId);

    boolean cancelRegister(Long detailId, Long userId);

    void autoCancelExpiredRegister();

    List<ScheduleDetail> getRecordsByUserId(Long userId);

    ScheduleDetail getDetailById(Long detailId);

    boolean pay(Long detailId, Long userId);
}
