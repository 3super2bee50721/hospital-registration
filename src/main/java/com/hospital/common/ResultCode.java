package com.hospital.common;

import lombok.Getter;

/**
 * 统一返回状态码枚举
 */
@Getter
public enum ResultCode {

    // ========== 通用状态码 200-999 ==========
    SUCCESS(200, "操作成功"),
    ERROR(500, "操作失败"),

    // ========== 参数错误 1000-1999 ==========
    PARAM_ERROR(1001, "参数错误"),
    PARAM_VALID_ERROR(1002, "参数校验失败"),
    PARAM_MISSING(1003, "缺少必要参数"),
    PARAM_FORMAT_ERROR(1004, "参数格式错误"),

    // ========== 用户错误 2000-2999 ==========
    USER_NOT_LOGIN(2001, "用户未登录"),
    USER_NOT_EXIST(2002, "用户不存在"),
    USER_PASSWORD_ERROR(2003, "密码错误"),
    USER_PHONE_EXIST(2004, "手机号已注册"),
    USER_ID_CARD_EXIST(2005, "身份证已注册"),
    USER_LOCKED(2006, "用户已被锁定"),
    USER_TOKEN_EXPIRED(2007, "登录已过期，请重新登录"),
    USER_PERMISSION_DENIED(2008, "权限不足"),

    // ========== 号源错误 3000-3999 ==========
    NO_AVAILABLE_NUMBER(3001, "号源已满"),
    NUMBER_LOCKED(3002, "号源已被锁定"),
    NUMBER_NOT_EXIST(3003, "号源不存在"),
    NUMBER_EXPIRED(3004, "号源已过期"),
    NUMBER_ALREADY_BOOKED(3005, "号源已被挂号"),
    NUMBER_IN_COOLDOWN(3006, "该号源刚被取消，请5分钟后再试"),
    NUMBER_CANCEL_LIMIT(3007, "今日取消次数已达上限（3次），请明日再试"),
    NUMBER_IP_LIMIT(3008, "操作过于频繁，请稍后再试"),

    // ========== 挂号/订单错误 4000-4999 ==========
    REGISTER_NOT_EXIST(4001, "挂号记录不存在"),
    REGISTER_EXPIRED(4002, "订单已过期，请重新挂号"),
    REGISTER_PAID(4003, "订单已支付"),
    REGISTER_UNPAID(4004, "订单未支付"),
    REGISTER_CANCELLED(4005, "订单已取消"),
    REGISTER_STATUS_ERROR(4006, "订单状态异常"),
    REGISTER_USER_MISMATCH(4007, "无权限操作该订单"),
    REGISTER_ALREADY_HAS(4008, "您已有未支付的订单，请先完成支付或取消"),

    // ========== 医生/排班错误 5000-5999 ==========
    DOCTOR_NOT_EXIST(5001, "医生不存在"),
    DOCTOR_NOT_AVAILABLE(5002, "医生今日无排班"),
    SCHEDULE_NOT_EXIST(5003, "排班不存在"),
    SCHEDULE_FULL(5004, "排班已满"),

    // ========== 科室错误 6000-6999 ==========
    DEPARTMENT_NOT_EXIST(6001, "科室不存在"),

    // ========== 验证码错误 7000-7999 ==========
    CAPTCHA_INVALID(7001, "验证码无效"),
    CAPTCHA_EXPIRED(7002, "验证码已过期，请重新获取"),
    CAPTCHA_VERIFY_FAILED(7003, "验证失败，请重试"),

    // ========== 支付错误 8000-8999 ==========
    PAY_FAILED(8001, "支付失败"),
    PAY_TIMEOUT(8002, "支付超时"),
    PAY_REFUND_FAILED(8003, "退款失败"),

    // ========== 系统错误 9000-9999 ==========
    SYSTEM_ERROR(9001, "系统繁忙，请稍后再试"),
    DB_ERROR(9002, "数据库异常"),
    REDIS_ERROR(9003, "缓存异常"),
    NETWORK_ERROR(9004, "网络异常"),
    FILE_ERROR(9005, "文件操作异常"),
    THIRD_PARTY_ERROR(9006, "第三方服务异常");

    private final Integer code;
    private final String message;

    ResultCode(Integer code, String message) {
        this.code = code;
        this.message = message;
    }

    /**
     * 根据code获取枚举
     */
    public static ResultCode getByCode(Integer code) {
        if (code == null) {
            return null;
        }
        for (ResultCode value : ResultCode.values()) {
            if (value.getCode().equals(code)) {
                return value;
            }
        }
        return null;
    }

    /**
     * 判断是否成功
     */
    public boolean isSuccess() {
        return this == SUCCESS;
    }
}