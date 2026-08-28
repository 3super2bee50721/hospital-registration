package com.hospital.service;

import com.hospital.entity.Doctor;
import java.util.List;

public interface DoctorService {

    /**
     * 获取所有医生
     */
    List<Doctor> getAllDoctors();

    /**
     * 根据科室获取医生列表
     */
    List<Doctor> getDoctorsByDepartment(String department);

    /**
     * 获取所有科室列表
     */
    List<String> getAllDepartments();
}