(function () {
  var toggle = document.querySelector('.axiora-password-toggle');
  var password = document.getElementById('password');
  var form = document.getElementById('kc-form-login');

  if (toggle && password) {
    toggle.addEventListener('click', function () {
      var isHidden = password.type === 'password';
      password.type = isHidden ? 'text' : 'password';
      toggle.classList.toggle('is-visible', isHidden);
      toggle.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
    });
  }

  if (form) {
    form.addEventListener('submit', function () {
      var submit = form.querySelector('.axiora-submit');
      if (!submit) return;
      submit.classList.add('is-loading');
      submit.disabled = true;
    });
  }

  var registrationLink = document.querySelector('.axiora-registration-link');
  if (registrationLink) {
    var configuredBaseUrl = registrationLink.getAttribute('data-frontend-base-url') || '';
    if (!configuredBaseUrl) {
      if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        configuredBaseUrl = 'http://localhost:5173';
      } else {
        configuredBaseUrl = window.location.protocol + '//' + window.location.hostname +
          (window.location.protocol === 'https:' ? '' : ':5173');
      }
    }
    registrationLink.href = configuredBaseUrl.replace(/\/$/, '') + '/organization-registration';
  }
}());
