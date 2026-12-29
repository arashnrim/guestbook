import type { APIRoute } from "astro";
import { actions } from "astro:actions";

export const prerender = false;

// The form posts here because the homepage is cached without its query string,
// which is where Astro keeps the name of the action to run. The outcome goes in
// the fragment, and Form.astro reveals the matching notice with :target.
export const ALL: APIRoute = ({ getActionResult, redirect }) => {
  const result = getActionResult(actions.sendMessage);
  if (!result) return redirect("/");

  return redirect(result.error ? "/#error" : "/#success");
};
