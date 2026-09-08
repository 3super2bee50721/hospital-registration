package com.hospital.service;

import com.hospital.dto.AuthRequest;
import com.hospital.dto.AuthResponse;
import com.hospital.entity.User;

public interface UserService {
    AuthResponse register(AuthRequest request);
    AuthResponse login(String username, String password);
    User getUserById(Long id);
}