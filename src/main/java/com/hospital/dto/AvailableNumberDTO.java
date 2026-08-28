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
    private Integer timeType;
    private String timeLabel;
    private Integer status;
}