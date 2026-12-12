import { Router } from "express";
import { asyncHandler } from "../middleware/errors.js";
import {
  getGithubAuthUrl,
  resolveGithubCallbackUrl,
  exchangeGithubCodeForToken,
  fetchGithubProfile,
  resolveGithubUser,
} from "../services/githubOAuth.js";
import { beginOAuthRedirect, handleOAuthCallback } from "../services/oauthShared.js";

export const authGithubRouter = Router();

authGithubRouter.get(
  "/github",
  asyncHandler(async (req, res) => {
    const redirectUri = resolveGithubCallbackUrl(req);
    return beginOAuthRedirect(res, (state) => getGithubAuthUrl(state, redirectUri));
  })
);

authGithubRouter.get(
  "/github/callback",
  asyncHandler(async (req, res) => {
    const redirectUri = resolveGithubCallbackUrl(req);
    return handleOAuthCallback({
      req,
      res,
      providerName: "github",
      onAuthenticate: async (code) => {
        const accessToken = await exchangeGithubCodeForToken(code, redirectUri);
        const profile = await fetchGithubProfile(accessToken);
        return resolveGithubUser(profile);
      },
    });
  })
);
