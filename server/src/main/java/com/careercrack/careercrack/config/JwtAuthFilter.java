package com.careercrack.careercrack.config;

import com.careercrack.careercrack.exceptions.ErrorResponse;
import com.careercrack.careercrack.repositories.UserRepository;
import com.careercrack.careercrack.services.JwtService;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.jspecify.annotations.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {
    private final UserRepository userRepository;
    private final JwtService jwtService;
    private final ObjectMapper objectMapper;

    public JwtAuthFilter(UserRepository userRepository, JwtService jwtService, ObjectMapper objectMapper) {
        this.userRepository = userRepository;
        this.jwtService = jwtService;
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain)
            throws IOException, ServletException {
        String authHeader = request.getHeader("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            Long userId = accountFor(authHeader.substring(7));
            if (userId == null) {
                writeUnauthorized(response);
                return;
            }

            if (SecurityContextHolder.getContext().getAuthentication() == null) {
                // the principal is the account's id, which CurrentUserService reads
                UsernamePasswordAuthenticationToken authToken =
                        new UsernamePasswordAuthenticationToken(userId, null, List.of());
                authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                SecurityContextHolder.getContext().setAuthentication(authToken);
            }
        }

        filterChain.doFilter(request, response);
    }

    // the account a token lets in, or null when it no longer counts
    private Long accountFor(String token) {
        JwtService.TokenClaims claims;
        try {
            claims = jwtService.read(token);
        } catch (JwtException e) {
            return null;
        }
        return userRepository
                .findTokenVersion(claims.userId())
                .filter(version -> version == claims.tokenVersion())
                .map(version -> claims.userId())
                .orElse(null);
    }

    private void writeUnauthorized(HttpServletResponse response) throws IOException {
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        objectMapper.writeValue(
                response.getWriter(),
                new ErrorResponse(HttpServletResponse.SC_UNAUTHORIZED, "Unauthorized", "Authentication is required"));
    }
}
