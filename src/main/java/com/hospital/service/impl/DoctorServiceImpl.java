package com.hospital.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.hospital.entity.Doctor;
import com.hospital.mapper.DoctorMapper;
import com.hospital.service.DoctorService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class DoctorServiceImpl implements DoctorService {

    @Autowired
    private DoctorMapper doctorMapper;

    @Override
    public List<Doctor> getAllDoctors() {
        return doctorMapper.selectList(
                new LambdaQueryWrapper<Doctor>()
                        .eq(Doctor::getDeleted, 0)
        );
    }

    @Override
    public List<Doctor> getDoctorsByDepartment(String department) {
        return doctorMapper.selectByDepartment(department);
    }

    @Override
    public List<String> getAllDepartments() {
        return doctorMapper.selectAllDepartments();
    }
}