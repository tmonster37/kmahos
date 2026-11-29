export const statusCodes = {
  SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED',
  IN_PROGRESS: 'IN_PROGRESS',
  PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE',
  SIGN_IN_REQUIRED: 'SIGN_IN_REQUIRED',
};

export const GoogleSignin = {
  configure: jest.fn(),
  hasPlayServices: jest.fn().mockResolvedValue(true),
  signIn: jest.fn().mockResolvedValue({
    type: 'success',
    data: {
      idToken: 'mock-google-id-token-abc-123',
      serverAuthCode: null,
      scopes: ['profile', 'email'],
      user: {
        id: 'google-user-1',
        email: 'patient.demo@gmail.com',
        name: 'Bệnh nhân Demo',
        photo: null,
        familyName: 'Demo',
        givenName: 'Bệnh nhân',
      },
    },
  }),
  signInSilently: jest.fn().mockResolvedValue({ type: 'noSavedCredentialFound', data: null }),
  signOut: jest.fn().mockResolvedValue(null),
  revokeAccess: jest.fn().mockResolvedValue(null),
  hasPreviousSignIn: jest.fn().mockReturnValue(false),
  getCurrentUser: jest.fn().mockReturnValue(null),
  getTokens: jest.fn().mockResolvedValue({
    idToken: 'mock-google-id-token-abc-123',
    accessToken: 'mock-google-access-token',
  }),
};
