<#import "template.ftl" as layout>
<@layout.registrationLayout displayInfo=false displayMessage=false; section>
    <#if section = "header">
        <div class="axiora-branding">
            <div class="axiora-brand">
                <img src="${url.resourcesPath}/img/axiora-logo.svg" alt="" aria-hidden="true">
                <span>AXIORA</span>
            </div>
            <div class="axiora-tagline">
                <span>PUTTING PEOPLE</span>
                <span>FIRST IN EVERY</span>
                <span>WORKSPACE</span>
                <span>MOMENT</span>
            </div>
            <span class="axiora-health-pattern pattern-one" aria-hidden="true"></span>
            <span class="axiora-health-pattern pattern-two" aria-hidden="true"></span>
            <img class="axiora-healthcare-professional"
                 src="${url.resourcesPath}/img/healthcare-professional.webp"
                 alt="Smiling healthcare professional">
        </div>
    <#elseif section = "form">
        <div class="axiora-mobile-brand">
            <img src="${url.resourcesPath}/img/axiora-logo.svg" alt="">
            <span>AXIORA</span>
        </div>
        <div class="axiora-login-heading">
            <h1>Welcome Back!</h1>
            <p>Enter your email and password.</p>
        </div>

        <#if message?has_content && message.type != "success">
            <div class="axiora-alert" role="alert">${kcSanitize(message.summary)?no_esc}</div>
        </#if>

        <form id="kc-form-login" class="axiora-form" action="${url.loginAction}" method="post">
            <div class="axiora-field">
                <label for="username">Email or username</label>
                <div class="axiora-input-wrap">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
                    <input id="username" name="username" value="${(login.username!'')}" type="text"
                           autocomplete="username" required autofocus>
                </div>
            </div>

            <div class="axiora-field">
                <label for="password">Password</label>
                <div class="axiora-input-wrap">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
                    <input id="password" name="password" type="password" autocomplete="current-password" required>
                    <button class="axiora-password-toggle" type="button" aria-label="Show password" aria-controls="password">
                        <svg class="eye-open" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
                    </button>
                </div>
            </div>

            <div class="axiora-options">
                <#if realm.resetPasswordAllowed>
                    <a href="${url.loginResetCredentialsUrl}">Forgot Password?</a>
                </#if>
            </div>

            <input class="axiora-submit" type="submit" value="Login">
        </form>

        <div class="axiora-divider" aria-hidden="true"><span>OR</span></div>

        <#if social.providers?? && social.providers?size gt 0>
            <#assign configuredProviders = []>
            <#list social.providers as p>
                <#if p.alias == "google" || p.alias == "facebook">
                    <#assign configuredProviders = configuredProviders + [p]>
                </#if>
            </#list>
            <#if configuredProviders?size gt 0>
                <div class="axiora-social">
                    <#list configuredProviders as p>
                        <a class="axiora-social-${p.alias}" href="${p.loginUrl}">
                            <span class="axiora-social-icon">${p.alias?substring(0,1)?upper_case}</span>
                            ${p.displayName!p.alias?capitalize}
                        </a>
                    </#list>
                </div>
            </#if>
        </#if>

        <#assign frontendUrl = properties.frontendUrl!''>
        <#assign validFrontendUrl = frontendUrl?matches("^https?://[^\\s]+$")>
        <p class="axiora-registration">
            Don't have an account?
            <#if validFrontendUrl>
                <a class="axiora-registration-link"
                   href="${frontendUrl?trim?remove_ending('/')}/organization-registration"><strong>Register Now</strong></a>
            <#else>
                <strong class="axiora-registration-error">Register Now unavailable: AXIORA_FRONTEND_URL is missing or invalid</strong>
            </#if>
        </p>
    </#if>
</@layout.registrationLayout>
