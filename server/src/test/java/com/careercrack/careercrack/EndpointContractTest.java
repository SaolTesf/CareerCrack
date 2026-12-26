package com.careercrack.careercrack;

import com.careercrack.careercrack.support.Api;
import com.careercrack.careercrack.support.HttpTest;
import jakarta.persistence.Entity;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import java.lang.reflect.Field;
import java.lang.reflect.GenericArrayType;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.lang.reflect.ParameterizedType;
import java.lang.reflect.Type;
import java.lang.reflect.WildcardType;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

import static org.assertj.core.api.Assertions.assertThat;

/** Rules that hold for every endpoint, including ones that are added later. */
class EndpointContractTest extends HttpTest {

    private static final String APP_PACKAGE = CareercrackApplicationTests.class.getPackageName();

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping mappings;

    @Test
    void everyEndpointExceptThePublicListNeedsAToken() {
        Set<String> open = new TreeSet<>();
        for (RequestMappingInfo endpoint : endpoints().keySet()) {
            for (RequestMethod method : endpoint.getMethodsCondition().getMethods()) {
                for (String pattern : endpoint.getPatternValues()) {
                    String path = pattern.replaceAll("\\{[^/]+}", "1");
                    if (anonymous().send(method.name(), path, Map.of()).status() != 401) {
                        open.add(method + " " + pattern);
                    }
                }
            }
        }

        assertThat(open).containsExactlyInAnyOrder("POST /api/auth/login", "POST /api/auth/register");
    }

    @Test
    void noEndpointAcceptsOrReturnsAnEntity() {
        Set<String> entities = new TreeSet<>();
        for (HandlerMethod endpoint : endpoints().values()) {
            Method method = endpoint.getMethod();
            Set<Type> types = new HashSet<>();
            collectTypes(method.getGenericReturnType(), types);
            for (Type parameter : method.getGenericParameterTypes()) {
                collectTypes(parameter, types);
            }
            types.stream()
                    .filter(type -> type instanceof Class<?> c && c.isAnnotationPresent(Entity.class))
                    .forEach(type -> entities.add(method.getDeclaringClass().getSimpleName() + "." + method.getName()
                            + ": " + ((Class<?>) type).getSimpleName()));
        }

        assertThat(entities).isEmpty();
    }

    @Test
    void aUserCannotOverwriteAnotherAccount() {
        Account victim = register();
        Account attacker = register();
        String attackersPassword = "chosen-by-the-attacker";

        Api.Response response = attacker.api().post("/api/users", Map.of(
                "id", victim.id(), "firstName", "Test", "lastName", "User",
                "username", victim.username(), "email", victim.email(),
                "hashedPassword", new BCryptPasswordEncoder(4).encode(attackersPassword)));

        assertThat(login(victim.username(), attackersPassword).status()).isEqualTo(401);
        assertThat(login(victim.username(), PASSWORD).status()).isEqualTo(200);
        assertThat(response.status()).isBetween(400, 499);
    }

    private Map<RequestMappingInfo, HandlerMethod> endpoints() {
        Map<RequestMappingInfo, HandlerMethod> own = new LinkedHashMap<>(mappings.getHandlerMethods());
        own.values().removeIf(handler -> !isOurs(handler.getBeanType()));
        return own;
    }

    // every type a request or an answer is made of: type arguments, and the fields of our own classes
    private static void collectTypes(Type type, Set<Type> found) {
        if (type == null || !found.add(type)) {
            return;
        }
        switch (type) {
            case ParameterizedType generic -> {
                collectTypes(generic.getRawType(), found);
                for (Type argument : generic.getActualTypeArguments()) {
                    collectTypes(argument, found);
                }
            }
            case GenericArrayType array -> collectTypes(array.getGenericComponentType(), found);
            case WildcardType wildcard -> {
                for (Type bound : wildcard.getUpperBounds()) {
                    collectTypes(bound, found);
                }
            }
            case Class<?> c when c.isArray() -> collectTypes(c.getComponentType(), found);
            case Class<?> c when isOurs(c) -> {
                collectTypes(c.getGenericSuperclass(), found);
                for (Field field : c.getDeclaredFields()) {
                    if (!Modifier.isStatic(field.getModifiers())) {
                        collectTypes(field.getGenericType(), found);
                    }
                }
            }
            default -> {
                // a type of the JDK or of a library
            }
        }
    }

    private static boolean isOurs(Class<?> type) {
        return type.getPackageName().startsWith(APP_PACKAGE);
    }
}
