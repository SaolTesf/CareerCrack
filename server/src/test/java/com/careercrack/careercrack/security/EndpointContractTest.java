package com.careercrack.careercrack.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.careercrack.careercrack.support.ApiTest;
import jakarta.persistence.Entity;
import java.lang.reflect.Field;
import java.lang.reflect.GenericArrayType;
import java.lang.reflect.ParameterizedType;
import java.lang.reflect.Type;
import java.lang.reflect.WildcardType;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

class EndpointContractTest extends ApiTest {

    private static final Set<String> PUBLIC = Set.of(
            "POST /api/auth/login",
            "POST /api/auth/register",
            "POST /internal/reminders/run"); // guarded by its own secret header

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping handlerMapping;

    // only this app's controllers: the API documentation pages come with a library
    private Map<RequestMappingInfo, HandlerMethod> endpoints() {
        Map<RequestMappingInfo, HandlerMethod> own = new java.util.HashMap<>(handlerMapping.getHandlerMethods());
        own.values().removeIf(handler -> !handler.getBeanType().getName().startsWith("com.careercrack."));
        return own;
    }

    @Test
    void everyEndpointExceptThePublicListNeedsAToken() throws Exception {
        List<String> open = new ArrayList<>();
        int checked = 0;
        for (RequestMappingInfo info : endpoints().keySet()) {
            for (var method : info.getMethodsCondition().getMethods()) {
                for (String pattern : info.getPatternValues()) {
                    String endpoint = method + " " + pattern;
                    if (PUBLIC.contains(endpoint)) {
                        continue;
                    }
                    String path = pattern.replaceAll("\\{[^}]+}", "1");
                    int answer = mockMvc.perform(request(HttpMethod.valueOf(method.name()), path))
                            .andReturn()
                            .getResponse()
                            .getStatus();
                    checked++;
                    if (answer != 401) {
                        open.add(endpoint + " -> " + answer);
                    }
                }
            }
        }
        assertThat(checked).isGreaterThan(50);
        assertThat(open).isEmpty();
    }

    @Test
    void noEndpointAcceptsOrReturnsAnEntity() {
        List<String> offenders = new ArrayList<>();
        endpoints().forEach((info, handler) -> {
            var method = handler.getMethod();
            List<Type> types = new ArrayList<>(List.of(method.getGenericParameterTypes()));
            types.add(method.getGenericReturnType());
            if (types.stream().anyMatch(type -> exposesEntity(type, new HashSet<>()))) {
                offenders.add(info.toString());
            }
        });
        assertThat(offenders).isEmpty();
    }

    @Test
    void aUserCannotOverwriteAnotherAccount() throws Exception {
        Account victim = register();
        Account attacker = register();
        String attackerHash = new BCryptPasswordEncoder().encode("attacker-password");

        int answer = mockMvc.perform(post("/api/users")
                        .header("Authorization", attacker.bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"id":%d,"firstName":"Taken","lastName":"Over","username":"%s","email":"%s",
                                 "hashedPassword":"%s"}
                                """.formatted(victim.id(), victim.username(), victim.email(), attackerHash)))
                .andReturn()
                .getResponse()
                .getStatus();

        assertThat(answer).isBetween(400, 499);
        login(victim.username(), PASSWORD).andExpect(status().isOk());
        login(victim.username(), "attacker-password").andExpect(status().isUnauthorized());
    }

    // a wildcard says nothing about what is sent, so it counts as a failure too
    private static boolean exposesEntity(Type type, Set<Type> seen) {
        if (!seen.add(type)) {
            return false;
        }
        if (type instanceof WildcardType) {
            return true;
        }
        if (type instanceof ParameterizedType parameterized) {
            if (exposesEntity(parameterized.getRawType(), seen)) {
                return true;
            }
            for (Type argument : parameterized.getActualTypeArguments()) {
                if (exposesEntity(argument, seen)) {
                    return true;
                }
            }
            return false;
        }
        if (type instanceof GenericArrayType array) {
            return exposesEntity(array.getGenericComponentType(), seen);
        }
        if (!(type instanceof Class<?> clazz)) {
            return false;
        }
        if (clazz.isArray()) {
            return exposesEntity(clazz.getComponentType(), seen);
        }
        if (clazz.isAnnotationPresent(Entity.class)) {
            return true;
        }
        if (clazz.isEnum() || !clazz.getName().startsWith("com.careercrack.")) {
            return false;
        }
        for (Field field : clazz.getDeclaredFields()) {
            if (!java.lang.reflect.Modifier.isStatic(field.getModifiers())
                    && exposesEntity(field.getGenericType(), seen)) {
                return true;
            }
        }
        return false;
    }
}
