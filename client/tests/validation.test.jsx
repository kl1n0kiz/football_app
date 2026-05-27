import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

function ErrorMessage({ text }) {
  return text ? <div role="alert">{text}</div> : null;
}

describe("frontend validation feedback", () => {
  it("shows understandable error text", () => {
    render(<ErrorMessage text="Ошибка валидации: заполните название команды" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Ошибка валидации");
  });
});
