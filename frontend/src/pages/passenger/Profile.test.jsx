import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "../../context/AuthContext";
import api from "../../services/api";
import Profile from "./Profile";

vi.mock("../../services/api", () => ({
  default: { get: vi.fn(), post: vi.fn() },
  apiError: (error) => error.message,
  unwrap: (response) => response.data,
}));

const currentUser = { id: "user-1", name: "Ada Passenger", email: "ada@example.com", role: "passenger" };

describe("Profile password change", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("transport_token", "old-token");
    localStorage.setItem("transport_user", JSON.stringify(currentUser));
    vi.clearAllMocks();
    api.get.mockResolvedValue({ data: { success: true, message: "Profile retrieved", data: currentUser } });
    api.post.mockResolvedValue({
      data: {
        success: true,
        message: "Password changed successfully. Other sessions were signed out.",
        data: { token: "fresh-token", user: currentUser },
      },
    });
  });

  it("replaces the stored session token with the fresh password-change token", async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <Profile />
        </AuthProvider>
      </MemoryRouter>,
    );

    await screen.findByRole("heading", { name: "Your profile" });
    fireEvent.change(screen.getAllByLabelText("Current password")[1], { target: { value: "CurrentPass123" } });
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "NewPassword123" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "NewPassword123" } });
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledWith("/api/auth/change-password", {
      currentPassword: "CurrentPass123",
      newPassword: "NewPassword123",
    }));
    await waitFor(() => expect(localStorage.getItem("transport_token")).toBe("fresh-token"));
  });
});
