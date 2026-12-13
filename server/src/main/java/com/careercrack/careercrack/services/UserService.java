package com.careercrack.careercrack.services;
// TODO: Replace usage of User entity with new User DTO
import com.careercrack.careercrack.dtos.UserResponse;
import com.careercrack.careercrack.mappers.UserMapper;
import com.careercrack.careercrack.models.User;
import com.careercrack.careercrack.repositories.UserRepository;
import com.careercrack.careercrack.exceptions.ResourceNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
public class UserService {
    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder;
    private final UserMapper userMapper;
    private final CurrentUserService currentUserService;

    public UserService(UserRepository userRepository, BCryptPasswordEncoder passwordEncoder, UserMapper userMapper,
                       CurrentUserService currentUserService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.userMapper = userMapper;
        this.currentUserService = currentUserService;
    }

    public List<UserResponse> getAllUsers() {
        return userMapper.toDto(userRepository.findAll());
    }

    public Optional<UserResponse> findById(Long id) {
        return userRepository.findById(id).map(userMapper::toDto);
    }

    public Optional<UserResponse> findByUserName(String username) {
        return Optional.ofNullable(userRepository.findByUsername(username)).map(userMapper::toDto);
    }

    public Optional<UserResponse> findByUserNameAndEmail(String username, String email) {
        return Optional.ofNullable(userRepository.findByUsernameAndEmail(username, email)).map(userMapper::toDto);
    }

    public Boolean existByEmail(String email) {
        return userRepository.existsByEmail(email);
    }

    public Boolean existByUsername(String username) {
        return userRepository.existsByUsername(username);
    }

    public UserResponse createUser(User user) {
        user.setHashedPassword(user.getHashedPassword()); // hashing already happens in register service method
        return userMapper.toDto(userRepository.save(user));
    }

    @Transactional
    public UserResponse updateUser(Long id, User user) {
        requireSelf(id);
        User existingUser = userRepository.findById(id).orElse(null);
        if (existingUser != null) {
            existingUser.setFirstName(user.getFirstName());
            existingUser.setLastName(user.getLastName());
            existingUser.setUsername(user.getUsername());
            existingUser.setEmail(user.getEmail());
            if (user.getHashedPassword() != null) {
                existingUser.setHashedPassword(passwordEncoder.encode(user.getHashedPassword()));
            }
            return userMapper.toDto(userRepository.save(existingUser));
        }
        return null;
    }

    @Transactional
    public void deleteUser(Long id) {
        requireSelf(id);
        userRepository.deleteById(id);
    }

    @Transactional(readOnly = true)
    public Optional<UserResponse> findSelfById(Long id) {
        requireSelf(id);
        return userRepository.findById(id).map(userMapper::toDto);
    }

    private void requireSelf(Long id) {
        if (!id.equals(currentUserService.getCurrentUserId())) {
            throw new ResourceNotFoundException("User not found");
        }
    }
}