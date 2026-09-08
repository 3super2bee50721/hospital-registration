package com.hospital.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class AvailableNumberDTO {
    private Long detailId;
    private Long scheduleId;
    private Integer number;
    private Integer timeType;   // 1-上午 2-下午
    private String timeLabel;
    private Integer status;
}