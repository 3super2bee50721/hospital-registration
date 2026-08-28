package com.hospital.controller;

import com.hospital.common.Result;
import com.hospital.entity.Doctor;
import com.hospital.service.DoctorService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/doctor")
@CrossOrigin(origins = "*", maxAge = 3600)
public class DoctorController {

    @Autowired
    private DoctorService doctorService;

    /**
     * 获取所有医生
     */
    @GetMapping("/list")
    public Result<List<Doctor>> getAllDoctors() {
        List<Doctor> doctors = doctorService.getAllDoctors();
        return Result.success(doctors);
    }

    /**
     * 根据科室获取医生列表
     */
    @GetMapping("/byDepartment")
    public Result<List<Doctor>> getDoctorsByDepartment(@RequestParam String department) {
        List<Doctor> doctors = doctorService.getDoctorsByDepartment(department);
        return Result.success(doctors);
    }

    /**
     * 获取所有科室列表
     */
    @GetMapping("/departments")
    public Result<List<String>> getAllDepartments() {
        List<String> departments = doctorService.getAllDepartments();
        return Result.success(departments);
    }
}