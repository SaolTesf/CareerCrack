package com.careercrack.careercrack.services;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.MalformedJwtException;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.util.Date;

/**
 * Login tokens. A token names an account by its id, which is never used again, and carries the account's token
 * version, which changes when the password changes or the person logs out.
 */
@Component
public class JwtService {

    private static final String VERSION_CLAIM = "ver";

    @Value("${jwt.secret}")
    private String SECRET_KEY;

    @Value("${jwt.expiration}")
    private Long JWT_EXPIRATION;

    public record TokenClaims(Long userId, int tokenVersion) {
    }

    private SecretKey getSignKey() {
        byte[] keyBytes = Decoders.BASE64.decode(SECRET_KEY);
        return Keys.hmacShaKeyFor(keyBytes);
    }

    public String generateToken(Long userId, int tokenVersion) {
        return Jwts.builder()
                .subject(String.valueOf(userId))
                .claim(VERSION_CLAIM, tokenVersion)
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + JWT_EXPIRATION))
                .signWith(getSignKey(), Jwts.SIG.HS256)
                .compact();
    }

    /**
     * What a token says, if this server signed it and it has not expired. Anything else is a JwtException.
     * The caller still has to compare the version with the account's.
     */
    public TokenClaims read(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(getSignKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
        Integer version = claims.get(VERSION_CLAIM, Integer.class);
        // tokens from before versions named the user and have none
        if (version == null || claims.getSubject() == null) {
            throw new MalformedJwtException("Not a current login token");
        }
        try {
            return new TokenClaims(Long.valueOf(claims.getSubject()), version);
        } catch (NumberFormatException e) {
            throw new MalformedJwtException("Not a current login token");
        }
    }
}
