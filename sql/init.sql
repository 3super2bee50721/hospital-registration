-- 创建数据库
CREATE DATABASE IF NOT EXISTS hospital_db DEFAULT CHARSET utf8mb4;

USE hospital_db;

-- 用户表
CREATE TABLE IF NOT EXISTS `user` (
    `id` BIGINT PRIMARY KEY AUTO_INCREMENT,
    `username` VARCHAR(50) NOT NULL COMMENT '用户名',
    `password` VARCHAR(100) NOT NULL COMMENT '密码',
    `real_name` VARCHAR(50) COMMENT '真实姓名',
    `phone` VARCHAR(20) COMMENT '手机号',
    `id_card` VARCHAR(18) COMMENT '身份证号',
    `age` INT COMMENT '年龄',
    `gender` VARCHAR(10) COMMENT '性别',
    `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `update_time` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    `deleted` TINYINT DEFAULT 0,
    UNIQUE KEY `uk_username` (`username`),
    UNIQUE KEY `uk_phone` (`phone`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户表';

-- 医生表
CREATE TABLE IF NOT EXISTS `doctor` (
    `id` BIGINT PRIMARY KEY AUTO_INCREMENT,
    `name` VARCHAR(50) NOT NULL COMMENT '医生姓名',
    `department` VARCHAR(100) NOT NULL COMMENT '科室',
    `title` VARCHAR(50) COMMENT '职称',
    `specialty` VARCHAR(255) COMMENT '专长',
    `introduction` TEXT COMMENT '简介',
    `experience` INT DEFAULT 0 COMMENT '工作经验(年)',
    `daily_limit` INT DEFAULT 50 COMMENT '每日号源上限',
    `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `update_time` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    `deleted` TINYINT DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='医生表';

-- 排班表
CREATE TABLE IF NOT EXISTS `schedule` (
    `id` BIGINT PRIMARY KEY AUTO_INCREMENT,
    `doctor_id` BIGINT NOT NULL COMMENT '医生ID',
    `work_date` DATE NOT NULL COMMENT '工作日期',
    `time_type` TINYINT NOT NULL COMMENT '1-上午 2-下午',
    `total_number` INT DEFAULT 20 COMMENT '总号源数',
    `price` INT DEFAULT 5000 COMMENT '挂号费(分)',
    `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `update_time` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY `uk_doctor_date_time` (`doctor_id`, `work_date`, `time_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='排班表';

-- 号源明细表
CREATE TABLE IF NOT EXISTS `schedule_detail` (
    `id` BIGINT PRIMARY KEY AUTO_INCREMENT,
    `schedule_id` BIGINT NOT NULL COMMENT '排班ID',
    `number` INT NOT NULL COMMENT '号序',
    `status` TINYINT DEFAULT 0 COMMENT '0-空闲 1-锁定 2-已挂号 3-已取消',
    `user_id` BIGINT COMMENT '预约用户ID',
    `patient_name` VARCHAR(50) COMMENT '患者姓名',
    `patient_phone` VARCHAR(20) COMMENT '患者手机号',
    `patient_id_card` VARCHAR(18) COMMENT '患者身份证',
    `lock_time` DATETIME COMMENT '锁定时间',
    `pay_time` DATETIME COMMENT '支付时间',
    `visit_time` DATETIME COMMENT '就诊时间',
    `version` INT DEFAULT 0 COMMENT '乐观锁版本号',
    `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `update_time` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY `uk_schedule_number` (`schedule_id`, `number`),
    KEY `idx_status_lock_time` (`status`, `lock_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='号源明细表';

-- 插入测试数据
INSERT INTO `doctor` (`name`, `department`, `title`, `specialty`, `experience`, `daily_limit`) VALUES
('张伟', '心血管内科', '主任医师', '冠心病、高血压、心力衰竭', 20, 30),
('李芳', '呼吸内科', '副主任医师', '慢性阻塞性肺疾病、哮喘', 15, 25),
('王强', '消化内科', '主治医师', '胃食管反流、幽门螺杆菌', 10, 20);

INSERT INTO `user` (`username`, `password`, `real_name`, `phone`, `id_card`, `age`, `gender`) VALUES
('zhangsan', '123456', '张三', '13800138001', '110101199001011234', 30, 'MALE'),
('lisi', '123456', '李四', '13800138002', '110101199002021235', 28, 'MALE');

-- 插入排班数据
INSERT INTO `schedule` (`doctor_id`, `work_date`, `time_type`, `total_number`, `price`) VALUES
(1, CURDATE(), 1, 20, 5000),
(1, CURDATE(), 2, 20, 5000),
(2, CURDATE(), 1, 15, 3000);

-- 生成号源明细（存储过程）
DELIMITER $$
CREATE PROCEDURE generate_schedule_details()
BEGIN
    DECLARE done INT DEFAULT FALSE;
    DECLARE s_id BIGINT;
    DECLARE total_num INT;
    DECLARE i INT;
    DECLARE cur CURSOR FOR SELECT id, total_number FROM schedule;
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = TRUE;

    OPEN cur;
    read_loop: LOOP
        FETCH cur INTO s_id, total_num;
        IF done THEN
            LEAVE read_loop;
        END IF;

        SET i = 1;
        WHILE i <= total_num DO
            INSERT IGNORE INTO schedule_detail (schedule_id, number, status) VALUES (s_id, i, 0);
            SET i = i + 1;
        END WHILE;
    END LOOP;
    CLOSE cur;
END$$
DELIMITER ;

CALL generate_schedule_details();
DROP PROCEDURE generate_schedule_details;
