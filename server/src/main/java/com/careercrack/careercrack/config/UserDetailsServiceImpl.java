package com.careercrack.careercrack.config;

import com.careercrack.careercrack.models.User;
import com.careercrack.careercrack.repositories.UserRepository;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

@Service
public class UserDetailsServiceImpl implements UserDetailsService {

    /** The account being logged in to. Its password and token version come from the same read. */
    public record Account(User user) implements UserDetails {
        @Override
        public Collection<? extends GrantedAuthority> getAuthorities() {
            return List.of();
        }

        @Override
        public String getPassword() {
            return user.getHashedPassword();
        }

        @Override
        public String getUsername() {
            return user.getUsername();
        }
    }

    private final UserRepository userRepository;

    public UserDetailsServiceImpl(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    /**
     * The account a login name means, whatever its capital letters: by email address if it contains '@', and
     * otherwise by username.
     */
    public Optional<User> find(String identifier) {
        User byUsername = userRepository.getUserByUsername(identifier);
        if (!identifier.contains("@")) {
            return Optional.ofNullable(byUsername);
        }
        // usernames chosen before they were limited may contain '@', but an address always means its owner.
        // Both are looked up every time, so that known and unknown addresses take as long
        User byEmail = userRepository.getUserByEmail(identifier);
        return Optional.ofNullable(byEmail != null ? byEmail : byUsername);
    }

    @Override
    public Account loadUserByUsername(String identifier) throws UsernameNotFoundException {
        return find(identifier)
                .map(Account::new)
                .orElseThrow(() -> new UsernameNotFoundException("No account with that name"));
    }
}
