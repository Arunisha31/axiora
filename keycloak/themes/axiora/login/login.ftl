<#import "template.ftl" as layout>
<@layout.registrationLayout displayMessage=false displayRequiredFields=false; section>
    <#if section = "header">
        <div class="axiora-story">
            <div class="axiora-story-mark">
                <img src="${url.resourcesPath}/img/axiora-logo.svg" alt="AXIORA">
                <span>AXIORA</span>
            </div>
            <div class="axiora-story-copy">
                <span class="axiora-quote-mark">"</span>
                <p>PUTTING PEOPLE FIRST<br>IN EVERY<br>WORKSPACE MOMENT</p>
            </div>
            <img class="axiora-healthcare-professional"
                 src="${url.resourcesPath}/img/healthcare-professional.png"
                 alt="Smiling healthcare professional">
        </div>
    <#elseif section = "form">
        <div class="axiora-login-heading">
            <h1>Welcome Back!</h1>
            <p>Enter your email and password.</p>
        </div>
        <#if message?has_content && message.type != "success">
            <div class="axiora-alert axiora-alert-${message.type}">
                ${kcSanitize(message.summary)?no_esc}
            </div>
        </#if>

        <form id="kc-form-login" class="axiora-form" action="${url.loginAction}" method="post">
            <div class="axiora-field">
                <input id="username" name="username" value="${(login.username!'')}" type="text"
                       autocomplete="username" placeholder="Enter Email Id" autofocus>
            </div>

            <div class="axiora-field">
                <input id="password" name="password" type="password"
                       autocomplete="current-password" placeholder="Enter Password">
            </div>

            <div class="axiora-options">
                <#if realm.resetPasswordAllowed>
                    <a href="${url.loginResetCredentialsUrl}">Forgot Password?</a>
                </#if>
            </div>

            <#if realm.rememberMe && !usernameHidden??>
                <label class="axiora-remember">
                    <input id="rememberMe" name="rememberMe" type="checkbox"
                           <#if login.rememberMe??>checked</#if>>
                    <span>Remember Me</span>
                </label>
            </#if>

            <input class="axiora-submit" type="submit" value="Login">
        </form>

        <#if realm.registrationAllowed>
            <p class="axiora-registration">
                Don't have an account? <a href="${url.registrationUrl}">Register Now</a>
            </p>
        </#if>
    </#if>
</@layout.registrationLayout>
