export const needsTwoFactorSetup = (user) => user.two_factor_required && !user.two_factor_enabled;

/** El usuario debe cambiar su contraseña temporal o configurar los dos pasos antes de usar la app. */
export const needsSetup = (user) => user.must_change_password || needsTwoFactorSetup(user);
