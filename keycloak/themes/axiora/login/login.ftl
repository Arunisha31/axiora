<#import "template.ftl" as layout>
<@layout.registrationLayout displayMessage=false displayRequiredFields=false; section>
    <#if section = "header">
        <span class="axiora-brand-name">AXIORA</span>
        <h1>Welcome back</h1>
        <p class="axiora-subtitle">Sign in to continue to your workspace.</p>
    <#elseif section = "form">
        <#if message?has_content && message.type != "success">
            <div class="axiora-alert axiora-alert-${message.type}">
                ${kcSanitize(message.summary)?no_esc}
            </div>
        </#if>

        <form id="kc-form-login" class="axiora-form" action="${url.loginAction}" method="post">
            <div class="axiora-field">
                <label for="username">Username or email</label>
                <input id="username" name="username" value="${(login.username!'')}" type="text"
                       autocomplete="username" autofocus>
            </div>

            <div class="axiora-field">
                <div class="axiora-label-row">
                    <label for="password">Password</label>
                    <#if realm.resetPasswordAllowed>
                        <a href="${url.loginResetCredentialsUrl}">Forgot password?</a>
                    </#if>
                </div>
                <input id="password" name="password" type="password" autocomplete="current-password">
            </div>

            <#if realm.rememberMe && !usernameHidden??>
                <label class="axiora-remember">
                    <input id="rememberMe" name="rememberMe" type="checkbox"
                           <#if login.rememberMe??>checked</#if>>
                    <span>Remember me</span>
                </label>
            </#if>

            <input class="axiora-submit" type="submit" value="Sign in">
        </form>

        <#if realm.registrationAllowed>
            <p class="axiora-registration">
                New to AXIORA? <a href="${url.registrationUrl}">Create an account</a>
            </p>
        </#if>
    </#if>
</@layout.registrationLayout>
