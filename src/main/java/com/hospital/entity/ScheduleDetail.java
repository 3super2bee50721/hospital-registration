package com.hospital.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@TableName("schedule_detail")
public class ScheduleDetail {
    @TableId(type = IdType.AUTO)
    private Long id;

    private Long scheduleId;
    private Integer number;
    private Integer status;

    private Long userId;
    private String patientName;
    private String patientPhone;
    private String patientIdCard;

    private LocalDateTime lockTime;
    private LocalDateTime payTime;
    private LocalDateTime visitTime;

    @Version
    private Integer version;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createTime;

    @TableField(fill = FieldFill.INSERT_UPDATE)
    private LocalDateTime updateTime;
}
