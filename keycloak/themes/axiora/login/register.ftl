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
            <h1>Create your account</h1>
            <p>Join your AXIORA workspace.</p>
        </div>

        <#if message?has_content && message.type != "success">
            <div class="axiora-alert" role="alert">${kcSanitize(message.summary)?no_esc}</div>
        </#if>

        <form id="kc-register-form" class="axiora-form axiora-register-form" action="${url.registrationAction}" method="post">
            <div class="axiora-field-row">
                <div class="axiora-field">
                    <label for="firstName">First name</label>
                    <div class="axiora-input-wrap">
                        <input id="firstName" name="firstName" value="${(register.formData.firstName!'')}" type="text" autocomplete="given-name" required>
                    </div>
                </div>
                <div class="axiora-field">
                    <label for="lastName">Last name</label>
                    <div class="axiora-input-wrap">
                        <input id="lastName" name="lastName" value="${(register.formData.lastName!'')}" type="text" autocomplete="family-name" required>
                    </div>
                </div>
            </div>

            <div class="axiora-field">
                <label for="email">Email</label>
                <div class="axiora-input-wrap">
                    <input id="email" name="email" value="${(register.formData.email!'')}" type="email" autocomplete="email" required>
                </div>
            </div>

            <#if !realm.registrationEmailAsUsername>
                <div class="axiora-field">
                    <label for="username">Username</label>
                    <div class="axiora-input-wrap">
                        <input id="username" name="username" value="${(register.formData.username!'')}" type="text" autocomplete="username" required>
                    </div>
                </div>
            </#if>

            <#if passwordRequired>
                <div class="axiora-field">
                    <label for="password">Password</label>
                    <div class="axiora-input-wrap">
                        <input id="password" name="password" type="password" autocomplete="new-password" required>
                    </div>
                </div>
                <div class="axiora-field">
                    <label for="password-confirm">Confirm password</label>
                    <div class="axiora-input-wrap">
                        <input id="password-confirm" name="password-confirm" type="password" autocomplete="new-password" required>
                    </div>
                </div>
            </#if>

            <div class="axiora-field">
                <label for="requestedRole">Employee role</label>
                <div class="axiora-input-wrap">
                    <select id="requestedRole" name="user.attributes.requestedRole" required>
                        <option value="" disabled <#if !(register.formData['user.attributes.requestedRole']??)>selected</#if>>Select an employee role</option>
                        <option value="HR" <#if (register.formData['user.attributes.requestedRole']!'') == 'HR'>selected</#if>>HR</option>
                        <option value="RECEPTIONIST" <#if (register.formData['user.attributes.requestedRole']!'') == 'RECEPTIONIST'>selected</#if>>RECEPTIONIST</option>
                        <option value="DOCTOR" <#if (register.formData['user.attributes.requestedRole']!'') == 'DOCTOR'>selected</#if>>DOCTOR</option>
                        <option value="NURSE" <#if (register.formData['user.attributes.requestedRole']!'') == 'NURSE'>selected</#if>>Nurse</option>
                        <option value="MANAGER" <#if (register.formData['user.attributes.requestedRole']!'') == 'MANAGER'>selected</#if>>Manager</option>
                    </select>
                </div>
            </div>

            <#if recaptchaRequired??>
                <div class="g-recaptcha" data-sitekey="${recaptchaSiteKey}" data-size="compact"></div>
            </#if>

            <input class="axiora-submit" type="submit" value="Create account">
        </form>
        <p class="axiora-registration">Already have an account? <a href="${url.loginUrl}"><strong>Login</strong></a></p>
    </#if>
</@layout.registrationLayout>
