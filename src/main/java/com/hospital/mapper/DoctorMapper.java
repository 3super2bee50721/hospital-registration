package com.hospital.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.hospital.entity.Doctor;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

@Mapper
public interface DoctorMapper extends BaseMapper<Doctor> {

    /**
     * 根据科室查询医生列表
     */
    @Select("SELECT * FROM doctor WHERE department = #{department} AND deleted = 0")
    List<Doctor> selectByDepartment(@Param("department") String department);

    /**
     * 查询所有科室（去重）
     */
    @Select("SELECT DISTINCT department FROM doctor WHERE deleted = 0")
    List<String> selectAllDepartments();
}
