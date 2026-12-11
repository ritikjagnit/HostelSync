package com.hostelsync.backend.repository;

import com.hostelsync.backend.entity.Role;
import com.hostelsync.backend.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Spring Data JPA repository for User entity operations.
 */
@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    Optional<User> findByEmailIgnoreCase(String email);

    Optional<User> findByUsernameIgnoreCase(String username);

    boolean existsByEmail(String email);

    boolean existsByUsernameIgnoreCase(String username);

    List<User> findByRole(Role role);

    List<User> findByActiveTrue();

    boolean existsByEmailAndIdNot(String email, Long id);
}

