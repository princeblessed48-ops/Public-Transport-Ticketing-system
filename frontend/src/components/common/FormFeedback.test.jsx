// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { FormErrorSummary, validateForm } from "./FormFeedback";

describe("form feedback", () => {
  it("returns plain field-specific errors for missing and malformed inputs", () => {
    const form = document.createElement("form");
    form.innerHTML = '<label><span>Email</span><input name="email" type="email" required value="not-an-email"></label><label><span>Name</span><input name="name" required value=""></label>';

    expect(validateForm(form)).toEqual({
      email: "Enter a valid email address.",
      name: "Name is required.",
    });
  });

  it("renders the summary as an assertive announcement", () => {
    render(<FormErrorSummary message="Please correct these fields." errors={{ email: "Enter a valid email address." }} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Please correct these fields.");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid email address.");
  });
});
