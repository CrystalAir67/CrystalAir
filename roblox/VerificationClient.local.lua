-- Place in StarterGui > VerificationGui. Add Frame with CodeBox (TextBox),
-- VerifyButton (TextButton), and optionally Status (TextLabel).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local remote = ReplicatedStorage:WaitForChild("SubmitVerificationCode")
local frame = script.Parent:WaitForChild("Frame")
local codeBox = frame:WaitForChild("CodeBox")
local button = frame:WaitForChild("VerifyButton")
local status = frame:FindFirstChild("Status")
button.Activated:Connect(function()
    button.Active = false
    button.Text = "Verifying..."
    local ok, success, message = pcall(function() return remote:InvokeServer(codeBox.Text) end)
    if status then status.Text = ok and message or "Could not contact verification service." end
    button.Text = "Verify"
    button.Active = true
end)
