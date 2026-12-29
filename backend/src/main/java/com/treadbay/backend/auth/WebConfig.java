package com.treadbay.backend.auth;

import com.treadbay.backend.service.AdminAccess;
import com.treadbay.backend.service.ShopAccess;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Map;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.HandlerMapping;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Rules for whole groups of addresses, so a new page can't forget them. */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    private final AdminAccess admin;
    private final ShopAccess access;

    public WebConfig(AdminAccess admin, ShopAccess access) {
        this.admin = admin;
        this.access = access;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
                if (request.getRequestURI().equals("/api/admin/login")) admin.requireAdmin(request);
                else admin.requireCode(request);
                return true;
            }
        }).addPathPatterns("/api/admin", "/api/admin/**");

        // a shop that was turned off is closed to everyone in it, except for entering a code, switching to
        // another shop and leaving
        registry.addInterceptor(new HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
                Long shop = shopId(request);
                access.requireOpen(shop, request.getUserPrincipal());
                if (request.getMethod().equals("POST")) access.markUsed(shop);
                return true;
            }
        }).addPathPatterns("/api/shops/*/**").excludePathPatterns("/api/shops/join", "/api/shops/*/registration-code",
            "/api/shops/*/default", "/api/shops/*/leave");
    }

    private static Long shopId(HttpServletRequest request) {
        var variables = (Map<?, ?>) request.getAttribute(HandlerMapping.URI_TEMPLATE_VARIABLES_ATTRIBUTE);
        Object id = variables.get("shopId") == null ? variables.get("id") : variables.get("shopId");
        try {
            return Long.valueOf(String.valueOf(id));
        } catch (NumberFormatException e) {
            return -1L; // no such shop
        }
    }
}
