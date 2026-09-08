package com.hospital.task;

import com.hospital.service.RegisterService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@EnableScheduling
@Slf4j
public class ScheduledTask {

    @Autowired
    private RegisterService registerService;

    // @Scheduled(cron = "0 */1 * * * ?")
    // public void autoCancelExpiredRegister() {
    //     try {
    //         registerService.autoCancelExpiredRegister();
    //     } catch (Exception e) {
    //         log.error("自动取消超时挂号任务异常", e);
    //     }
    // }
}