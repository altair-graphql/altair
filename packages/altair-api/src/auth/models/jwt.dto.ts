export interface JwtDto {
  userId: string;
  purpose?: string;
  /**
   * Issued at
   */
  iat: number;
  /**
   * Expiration time
   */
  exp: number;
}
