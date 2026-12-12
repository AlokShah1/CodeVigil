import { Router } from "express";
import { asyncHandler } from "../middleware/errors.js";
import {
  getGoogleAuthUrl,
  resolveGoogleCallbackUrl,
  verifyIdToken,
  exchangeCodeForTokens,
  resolveGoogleUser,
} from "../services/googleOAuth.js";
import { beginOAuthRedirect, handleOAuthCallback } from "../services/oauthShared.js";

export const authGoogleRouter = Router();

authGoogleRouter.get(
  "/google",
  asyncHandler(async (req, res) => {
    const redirectUri = resolveGoogleCallbackUrl(req);
    return beginOAuthRedirect(res, (state) => getGoogleAuthUrl(state, redirectUri));
  })
);

authGoogleRouter.get(
  "/google/callback",
  asyncHandler(async (req, res) => {
    const redirectUri = resolveGoogleCallbackUrl(req);
    return handleOAuthCallback({
      req,
      res,
      providerName: "google",
      onAuthenticate: async (code) => {
        const tokens = await exchangeCodeForTokens(code, redirectUri);
        const payload = await verifyIdToken(tokens.id_token);
        return resolveGoogleUser(payload);
      },
    });
  })
);
