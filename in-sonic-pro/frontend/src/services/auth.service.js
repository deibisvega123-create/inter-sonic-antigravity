/**
 * =============================================================================
 * IN-SONIC: SERVICIO DE AUTENTICACIÓN DEL FRONTEND
 * =============================================================================
 * Autentica usuarios y administradores contra la base de datos relacional activa.
 * Cero Mocks / Cero simulación en memoria.
 * =============================================================================
 */

import { apiService } from './api.service';

export const authService = {
  /**
   * Inicia sesión con correo y contraseña conectándose al Backend activo (puerto 5000)
   * @param {string} email
   * @param {string} password
   */
  async login(email, password) {
    if (!email || !password) {
      return { success: false, error: 'Debe ingresar correo y contraseña.' };
    }

    const res = await apiService.login(email, password);

    if (!res.success) {
      return {
        success: false,
        error: res.error || 'Credenciales inválidas en el sistema.',
      };
    }

    // Guardar token en sessionStorage seguro para la sesión actual
    if (res.data?.session?.access_token) {
      sessionStorage.setItem('in_sonic_token', res.data.session.access_token);
      sessionStorage.setItem('in_sonic_profile', JSON.stringify(res.data.profile));
    }

    return {
      success: true,
      data: res.data,
      requiere_2fa: res.requiere_2fa || false,
      message: res.message,
    };
  },

  /**
   * Valida el código 2FA obligatorio de Administrador
   */
  async verificar2fa(email, codigo) {
    const res = await apiService.verificar2faAdmin(email, codigo);
    if (!res.success) {
      return { success: false, error: res.error || 'Código de seguridad incorrecto.' };
    }
    if (res.data?.session?.access_token) {
      sessionStorage.setItem('in_sonic_token', res.data.session.access_token);
      sessionStorage.setItem('in_sonic_profile', JSON.stringify(res.data.profile));
    }
    return { success: true, data: res.data };
  },

  /**
   * Cierra la sesión activa
   */
  async logout() {
    sessionStorage.removeItem('in_sonic_token');
    sessionStorage.removeItem('in_sonic_profile');
    return { success: true };
  },

  /**
   * Obtiene la sesión activa almacenada
   */
  async getSession() {
    const token = sessionStorage.getItem('in_sonic_token');
    const profileStr = sessionStorage.getItem('in_sonic_profile');

    if (!token || !profileStr) {
      return { success: false, session: null };
    }

    try {
      const profile = JSON.parse(profileStr);
      return {
        success: true,
        session: { token, user: { email: profile.correo, id: profile.id } },
        profile,
      };
    } catch (e) {
      return { success: false, session: null };
    }
  },
};
