package com.hospital.dto;

import lombok.Data;

import javax.validation.constraints.NotBlank;

@Data
public class AuthRequest {
    @NotBlank(message = "用户名不能为空")
    private String username;
    @NotBlank(message = "密码不能为空")
    private String password;
    private String realName;  // 注册时使用
    private String phone;
    private String idCard;
    private Integer age;
    private String gender;
}