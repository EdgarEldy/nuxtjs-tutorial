/** Credentials accepted by the public login endpoint. */
export interface LoginRequest {
  email: string
  password: string
}

/** Registration fields retain the API's snake_case naming. */
export interface RegisterRequest {
  first_name: string
  last_name: string
  username: string
  email: string
  password: string
  confirm_password: string
}

/** Activation binds the six-digit code to an email address. */
export interface ActivateAccountRequest {
  email: string
  activation_code: string
}

/** Authentication tokens and expiry metadata returned by the API. */
export interface AuthResponse {
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
}

/** The recovery endpoint does not reveal whether this email exists. */
export interface ForgotPasswordRequest {
  email: string
}

/** Password reset body; the token belongs in the query string instead. */
export interface ResetPasswordRequest {
  new_password: string
  confirm_password: string
}

/** Permission representation included in a user role. */
export interface PermissionResponse {
  id: number
  resource: string
  action: string
}

/** Role representation returned as part of a user. */
export interface RoleResponse {
  id: number
  role_name: string
  permissions: PermissionResponse[]
}

/** Current account data; access decisions use JWT claims instead. */
export interface UserResponse {
  id: number
  first_name: string
  last_name: string
  username: string
  email: string
  enabled: boolean
  account_locked: boolean
  roles: RoleResponse[]
}

/** Only username and email are editable through the user endpoint. */
export interface UpdateProfileRequest {
  username?: string
  email?: string
}
