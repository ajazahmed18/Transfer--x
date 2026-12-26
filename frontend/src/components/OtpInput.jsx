import React, { useRef, useEffect } from 'react';

// Simple 6-digit code input box (like an OTP input)
export const OtpInput = ({
  value = '',
  onChange,
  onComplete,
  disabled = false,
  autoFocus = true,
}) => {
  const inputRefs = useRef([]);

  // Turn the code string into an array of 6 single characters
  const digits = [0, 1, 2, 3, 4, 5].map((i) => {
    const char = value[i] || '';
    return char === ' ' ? '' : char;
  });

  // Focus the first box when the component opens
  useEffect(() => {
    if (autoFocus && !disabled && inputRefs.current[0]) {
      inputRefs.current[0].focus();
    }
  }, [autoFocus, disabled]);

  // Save the updated array of digits back as a string (keep empty middle slots as spaces)
  function saveDigits(newDigits) {
    const code = newDigits.map((d) => d || ' ').join('').trimEnd();
    onChange(code);

    // If all 6 boxes are filled, notify parent
    const onlyNumbers = code.replace(/\D/g, '');
    if (onlyNumbers.length === 6 && onComplete) {
      onComplete(onlyNumbers);
    }
  }

  // Handle typing or deleting inside one box
  function handleChange(index, e) {
    if (disabled) return;

    // Keep only numbers (0-9)
    const numbers = e.target.value.replace(/\D/g, '');
    const newDigits = [...digits];

    // If user cleared the box
    if (numbers === '') {
      newDigits[index] = '';
      saveDigits(newDigits);
      return;
    }

    // If user typed or autofilled multiple digits at once
    if (numbers.length > 1) {
      const sixDigits = numbers.slice(0, 6);
      onChange(sixDigits);
      const nextBox = Math.min(sixDigits.length, 5);
      inputRefs.current[nextBox]?.focus();
      if (sixDigits.length === 6 && onComplete) {
        onComplete(sixDigits);
      }
      return;
    }

    // Normal case: user typed 1 digit
    newDigits[index] = numbers;
    saveDigits(newDigits);

    // Move cursor to the next box
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  // Handle Backspace and Left/Right arrow keys
  function handleKeyDown(index, e) {
    if (disabled) return;

    if (e.key === 'Backspace') {
      e.preventDefault();
      const newDigits = [...digits];

      if (newDigits[index] !== '') {
        newDigits[index] = '';
        saveDigits(newDigits);
      } else if (index > 0) {
        newDigits[index - 1] = '';
        saveDigits(newDigits);
        inputRefs.current[index - 1]?.focus();
      }
    }

    if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    }

    if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  }

  // Handle pasting a full 6-digit code
  function handlePaste(e) {
    e.preventDefault();
    if (disabled) return;

    const pasted = e.clipboardData.getData('text');
    const cleanCode = pasted.replace(/\D/g, '').slice(0, 6);

    if (cleanCode.length > 0) {
      onChange(cleanCode);
      const nextBox = Math.min(cleanCode.length, 5);
      inputRefs.current[nextBox]?.focus();
      if (cleanCode.length === 6 && onComplete) {
        onComplete(cleanCode);
      }
    }
  }

  // Reusable function to render one digit input box
  function renderBox(index) {
    const isFilled = digits[index] !== '';

    return (
      <input
        key={index}
        id={`otp-box-${index}`}
        ref={(el) => {
          inputRefs.current[index] = el;
        }}
        type="text"
        inputMode="numeric"
        maxLength={1}
        value={digits[index]}
        disabled={disabled}
        onChange={(e) => handleChange(index, e)}
        onKeyDown={(e) => handleKeyDown(index, e)}
        onPaste={handlePaste}
        aria-label={`Digit ${index + 1}`}
        className={`w-10 h-12 sm:w-12 sm:h-14 text-center text-xl sm:text-2xl font-mono font-bold rounded-xl border outline-none transition-all focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-50 disabled:cursor-not-allowed ${
          isFilled
            ? 'bg-indigo-50 text-indigo-900 border-indigo-400'
            : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300'
        }`}
      />
    );
  }

  return (
    <div id="otp-input-container" className="flex items-center justify-center gap-2">
      <div className="flex items-center gap-2">
        {[0, 1, 2].map(renderBox)}
      </div>

      {/* Dot between first 3 and last 3 digits */}
      <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 mx-1" />

      <div className="flex items-center gap-2">
        {[3, 4, 5].map(renderBox)}
      </div>
    </div>
  );
};
