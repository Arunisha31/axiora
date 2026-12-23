<#import "template.ftl" as layout>
<@layout.registrationLayout displayMessage=false displayRequiredFields=false; section>
    <#if section = "header">
        <div class="axiora-branding">
            <div class="axiora-brand">
                <img src="${url.resourcesPath}/img/axiora-logo.svg" alt="" aria-hidden="true">
                <span>AXIORA</span>
            </div>
            <div class="axiora-tagline">
                <p>Empowering People.</p>
                <p>Simplifying Operations.</p>
            </div>
            <span class="axiora-decoration axiora-decoration-one" aria-hidden="true"></span>
            <span class="axiora-decoration axiora-decoration-two" aria-hidden="true"></span>
            <img class="axiora-healthcare-professional"
                 src="${url.resourcesPath}/img/healthcare-professional.webp"
                 alt="Smiling healthcare professional">
        </div>
    <#elseif section = "form">
        <div class="axiora-mobile-brand" aria-label="AXIORA">
            <img src="${url.resourcesPath}/img/axiora-logo.svg" alt="">
            <span>AXIORA</span>
        </div>

        <div class="axiora-login-heading">
            <h1>Welcome back</h1>
            <p>Sign in to your AXIORA workspace.</p>
        </div>

        <#if message?has_content && message.type != "success">
            <div class="axiora-alert axiora-alert-${message.type}" role="alert">
                ${kcSanitize(message.summary)?no_esc}
            </div>
        </#if>

        <form id="kc-form-login" class="axiora-form" action="${url.loginAction}" method="post">
            <div class="axiora-field">
                <label for="username">Email or username</label>
                <div class="axiora-input-wrap">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z"/></svg>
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
                        <svg class="eye-closed" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 6.2A10.7 10.7 0 0 1 12 6c6.5 0 10 6 10 6a16 16 0 0 1-2.1 2.8M6.2 6.3C3.4 8.2 2 12 2 12s3.5 6 10 6c1.1 0 2.1-.2 3-.5"/></svg>
                    </button>
                </div>
            </div>

            <div class="axiora-options">
                <#if realm.rememberMe && !usernameHidden??>
                    <label class="axiora-remember">
                        <input id="rememberMe" name="rememberMe" type="checkbox"
                               <#if login.rememberMe??>checked</#if>>
                        <span>Remember me</span>
                    </label>
                </#if>
                <#if realm.resetPasswordAllowed>
                    <a href="${url.loginResetCredentialsUrl}">Forgot password?</a>
                </#if>
            </div>

            <button class="axiora-submit" type="submit">
                <span class="axiora-submit-label">Sign in</span>
                <span class="axiora-submit-loading" aria-hidden="true"></span>
            </button>
        </form>

        <#if realm.registrationAllowed>
            <p class="axiora-registration">
                Don't have an account? <a href="${url.registrationUrl}">Register now</a>
            </p>
        </#if>
    </#if>
</@layout.registrationLayout>
