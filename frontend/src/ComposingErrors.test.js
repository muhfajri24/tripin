import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { Simulate } from "react-dom/test-utils";

jest.mock("./components/TripView", () => () => <p>TripView mock</p>);
jest.mock("./components/MapView", () => () => <p>MapView mock</p>);

import { ComposingCanvas, parseErrorInfo } from "./pages/CreateItineraryPage";

describe("parseErrorInfo helper", () => {
  test("returns null when no error provided", () => {
    expect(parseErrorInfo(null)).toBeNull();
    expect(parseErrorInfo("")).toBeNull();
  });

  test("correctly parses 422 validation error with fields", () => {
    const error = {
      message: "Permintaan rencana belum lengkap",
      status: 422,
      code: "INVALID_REQUEST",
      fields: {
        destinationId: "Tujuan belum dipilih",
        budget: "Anggaran minimal Rp 50.000",
      },
      retryable: false,
    };
    const parsed = parseErrorInfo(error);
    expect(parsed).not.toBeNull();
    expect(parsed.status).toBe(422);
    expect(parsed.code).toBe("INVALID_REQUEST");
    expect(parsed.fields).toEqual(error.fields);
    expect(parsed.isConflictOrValidation).toBe(true);
    expect(parsed.isNetworkOrServer).toBe(false);
  });

  test("correctly parses 409 revision conflict error", () => {
    const error = {
      message: "Revisi request tidak sama dengan snapshot itinerary",
      status: 409,
      code: "REVISION_CONFLICT",
      retryable: false,
    };
    const parsed = parseErrorInfo(error);
    expect(parsed.status).toBe(409);
    expect(parsed.isConflictOrValidation).toBe(true);
    expect(parsed.isNetworkOrServer).toBe(false);
  });

  test("correctly parses 503 network outage or service failure", () => {
    const error = {
      message: "Backend belum dapat dihubungi. Jalankan FastAPI dan periksa konfigurasi API.",
      status: 503,
      retryable: true,
    };
    const parsed = parseErrorInfo(error);
    expect(parsed.status).toBe(503);
    expect(parsed.isConflictOrValidation).toBe(false);
    expect(parsed.isNetworkOrServer).toBe(true);
  });

  test("correctly parses 504 timeout error", () => {
    const error = {
      message: "Permintaan dibatalkan atau melebihi batas waktu. Coba lagi.",
      status: 504,
      retryable: true,
    };
    const parsed = parseErrorInfo(error);
    expect(parsed.status).toBe(504);
    expect(parsed.isConflictOrValidation).toBe(false);
    expect(parsed.isNetworkOrServer).toBe(true);
  });
});

describe("ComposingCanvas Component", () => {
  let container, root;

  beforeEach(() => {
    global.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    jest.restoreAllMocks();
  });

  const getButton = (text) =>
    [...container.querySelectorAll("button")].find((b) =>
      b.textContent.toLowerCase().includes(text.toLowerCase()),
    );

  test("renders 422 validation error with field details and review action", async () => {
    const onRetry = jest.fn();
    const onBackToReview = jest.fn();
    const onStartOver = jest.fn();

    const validationError = {
      message: "Validasi request gagal",
      status: 422,
      code: "INVALID_REQUEST",
      fields: {
        destinationId: "Tujuan belum ditentukan",
        budget: "Anggaran tidak valid",
      },
    };

    await act(async () => {
      root.render(
        <ComposingCanvas
          reduced={true}
          error={validationError}
          emptyResult={false}
          hasResult={false}
          onRetry={onRetry}
          onBackToReview={onBackToReview}
          onStartOver={onStartOver}
        />,
      );
    });

    // Heading for 422/conflict
    const heading = container.querySelector("h2");
    expect(heading.textContent).toBe("Permintaan rencana belum sesuai");

    // Error message rendered
    const msg = container.querySelector('[data-testid="composing-error-message"]');
    expect(msg).not.toBeNull();
    expect(msg.textContent).toContain("Validasi request gagal");

    // Fields rendered
    const fieldsContainer = container.querySelector(
      '[data-testid="composing-error-fields"]',
    );
    expect(fieldsContainer).not.toBeNull();
    expect(fieldsContainer.textContent).toContain("destinationId");
    expect(fieldsContainer.textContent).toContain("Tujuan belum ditentukan");
    expect(fieldsContainer.textContent).toContain("budget");
    expect(fieldsContainer.textContent).toContain("Anggaran tidak valid");

    // Primary action for 4xx/conflict: "Periksa dan ubah rencana"
    const reviewBtn = getButton("Periksa dan ubah rencana");
    expect(reviewBtn).not.toBeNull();
    await act(async () => {
      Simulate.click(reviewBtn);
    });
    expect(onBackToReview).toHaveBeenCalledTimes(1);

    // Secondary retry button exists
    const retryBtn = getButton("Coba lagi");
    expect(retryBtn).not.toBeNull();
  });

  test("renders 409 conflict error with proper title, message and review button", async () => {
    const onRetry = jest.fn();
    const onBackToReview = jest.fn();

    const conflictError = {
      message: "Revisi request tidak sama dengan snapshot itinerary",
      status: 409,
      code: "REVISION_CONFLICT",
    };

    await act(async () => {
      root.render(
        <ComposingCanvas
          reduced={true}
          error={conflictError}
          emptyResult={false}
          hasResult={false}
          onRetry={onRetry}
          onBackToReview={onBackToReview}
        />,
      );
    });

    const heading = container.querySelector("h2");
    expect(heading.textContent).toBe("Permintaan rencana belum sesuai");

    const msg = container.querySelector('[data-testid="composing-error-message"]');
    expect(msg.textContent).toContain(
      "Revisi request tidak sama dengan snapshot itinerary",
    );

    const reviewBtn = getButton("Periksa dan ubah rencana");
    expect(reviewBtn).not.toBeNull();
    await act(async () => {
      Simulate.click(reviewBtn);
    });
    expect(onBackToReview).toHaveBeenCalledTimes(1);
  });

  test("renders 503 / network outage error with retry action", async () => {
    const onRetry = jest.fn();
    const onBackToReview = jest.fn();

    const outageError = {
      message: "Backend belum dapat dihubungi. Jalankan FastAPI dan periksa konfigurasi API.",
      status: 503,
      retryable: true,
    };

    await act(async () => {
      root.render(
        <ComposingCanvas
          reduced={true}
          error={outageError}
          emptyResult={false}
          hasResult={false}
          onRetry={onRetry}
          onBackToReview={onBackToReview}
        />,
      );
    });

    // Heading for network/service outage
    const heading = container.querySelector("h2");
    expect(heading.textContent).toBe("Layanan perencana belum bisa dihubungi");

    const msg = container.querySelector('[data-testid="composing-error-message"]');
    expect(msg.textContent).toContain("Backend belum dapat dihubungi");

    // Primary action for 503/network: "Coba lagi"
    const retryBtn = getButton("Coba lagi");
    expect(retryBtn).not.toBeNull();
    await act(async () => {
      Simulate.click(retryBtn);
    });
    expect(onRetry).toHaveBeenCalledTimes(1);

    // Secondary action: "Ubah rencana"
    const editBtn = getButton("Ubah rencana");
    expect(editBtn).not.toBeNull();
    await act(async () => {
      Simulate.click(editBtn);
    });
    expect(onBackToReview).toHaveBeenCalledTimes(1);
  });

  test("renders distinct no_plan_found (emptyResult) state explaining rules & constraints", async () => {
    const onBackToReview = jest.fn();
    const onStartOver = jest.fn();

    await act(async () => {
      root.render(
        <ComposingCanvas
          reduced={true}
          error={null}
          emptyResult={true}
          hasResult={false}
          onBackToReview={onBackToReview}
          onStartOver={onStartOver}
        />,
      );
    });

    const heading = container.querySelector("h2");
    expect(heading.textContent).toBe("Belum ada tempat yang cocok");

    const emptyMsg = container.querySelector('[data-testid="composing-empty-message"]');
    expect(emptyMsg).not.toBeNull();
    // Explains rules/constraints catalog limitations, never claiming trained AI
    expect(emptyMsg.textContent).toContain("batasan durasi, anggaran, dan kriteria rute");
    expect(emptyMsg.textContent.toLowerCase()).not.toContain("kecerdasan buatan");
    expect(emptyMsg.textContent.toLowerCase()).not.toContain("ai model");

    const prefBtn = getButton("Ubah preferensi");
    expect(prefBtn).not.toBeNull();
    await act(async () => {
      Simulate.click(prefBtn);
    });
    expect(onBackToReview).toHaveBeenCalledTimes(1);

    const restartBtn = getButton("Mulai lagi");
    expect(restartBtn).not.toBeNull();
    await act(async () => {
      Simulate.click(restartBtn);
    });
    expect(onStartOver).toHaveBeenCalledTimes(1);
  });

  test("verifies mobile layout styling and minimum touch target requirements", async () => {
    const conflictError = {
      message: "Validasi gagal",
      status: 400,
    };

    await act(async () => {
      root.render(
        <ComposingCanvas
          reduced={true}
          error={conflictError}
          emptyResult={false}
          hasResult={false}
          onRetry={jest.fn()}
          onBackToReview={jest.fn()}
        />,
      );
    });

    const buttons = container.querySelectorAll("button");
    expect(buttons.length).toBeGreaterThanOrEqual(1);

    // Check minimum touch targets and mobile-friendly wrapping
    buttons.forEach((btn) => {
      expect(btn.className).toContain("min-h-[48px]");
      expect(btn.className).toContain("rounded-full");
    });

    const btnWrapper = buttons[0].parentElement;
    expect(btnWrapper.className).toContain("flex-wrap");
  });

  test("renders concrete backend conflict reasons when no_plan_found provides them", async () => {
    await act(async () => {
      root.render(
        <ComposingCanvas
          reduced={true}
          error={null}
          emptyResult={true}
          emptyReasons={[
            "Biaya diketahui melebihi budget setelah cadangan",
            "Jam buka belum terverifikasi: Pantai A",
          ]}
          hasResult={false}
          onBackToReview={jest.fn()}
          onStartOver={jest.fn()}
        />,
      );
    });

    const reasons = container.querySelector('[data-testid="composing-empty-reasons"]');
    expect(reasons).not.toBeNull();
    expect(reasons.textContent).toContain("Biaya diketahui melebihi budget setelah cadangan");
    expect(reasons.textContent).toContain("Jam buka belum terverifikasi: Pantai A");
  });
});
