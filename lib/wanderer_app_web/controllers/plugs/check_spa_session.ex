defmodule WandererAppWeb.Plugs.CheckSpaSession do
  @moduledoc """
  Session-based authentication for the EVE Nova SPA (`/api/spa/*`).

  Reads the Ueberauth browser session cookie (`:user_id`), loads the user with
  their characters, and installs the user as a *plain* Ash actor so the
  `WandererApp.Api.Policies.MapScoped.Trusted` bypass applies. Unauthenticated
  requests get a 401 JSON response — the SPA consumes JSON and must never
  receive an HTML redirect like the LiveView `UserAuth` on_mount hooks do.

  This is deliberately separate from:

    * `WandererAppWeb.Plugs.CheckJsonApiAuth` — token-only (map API key), used
      by the public `/api/v1` surface for external tools.
    * `WandererAppWeb.UserAuth` — LiveView on_mount hooks that redirect to
      `/welcome` / `/characters`.

  Per-map access control is NOT enforced here: it is enforced downstream by the
  SPA controllers reusing `WandererApp.Maps.get_available_maps/1`, the same
  source of truth the LiveViews use. This plug only answers "who is the browser
  user, if any".
  """
  import Plug.Conn

  alias WandererApp.Api.User
  alias Ash.PlugHelpers

  def init(opts), do: opts

  def call(conn, _opts) do
    case fetch_user(conn) do
      {:ok, user} ->
        conn
        |> assign(:current_user, user)
        |> assign(:current_user_role, current_user_role(user))
        |> PlugHelpers.set_actor(user)

      :error ->
        conn
        |> put_status(:unauthorized)
        |> put_resp_content_type("application/json")
        |> send_resp(401, Jason.encode!(%{error: "Authentication required"}))
        |> halt()
    end
  end

  defp fetch_user(conn) do
    user_id = get_session(conn, :user_id)

    if is_nil(user_id) do
      :error
    else
      case User.by_id(user_id, load: :characters) do
        {:ok, %User{} = user} -> {:ok, user}
        _ -> :error
      end
    end
  end

  defp current_user_role(user) do
    admins = WandererApp.Env.admins()

    if Enum.empty?(admins) or user.hash in admins do
      :admin
    else
      :user
    end
  end
end