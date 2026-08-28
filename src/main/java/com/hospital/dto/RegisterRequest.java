package com.hospital.dto;

import lombok.Data;
import javax.validation.constraints.NotBlank;
import javax.validation.constraints.NotNull;

@Data
public class RegisterRequest {
    @NotNull(message = "号源ID不能为空")
    private Long detailId;

    @NotNull(message = "用户ID不能为空")
    private Long userId;

    @NotBlank(message = "患者姓名不能为空")
    private String patientName;

    @NotBlank(message = "患者手机号不能为空")
    private String patientPhone;

    @NotBlank(message = "患者身份证不能为空")
    private String patientIdCard;
}
