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
}());
