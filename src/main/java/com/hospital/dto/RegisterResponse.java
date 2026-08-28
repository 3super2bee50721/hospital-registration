package com.hospital.dto;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class RegisterResponse {
    private Long detailId;
    private String orderNo;
    private LocalDateTime expireTime;
    private Integer amount;
}
