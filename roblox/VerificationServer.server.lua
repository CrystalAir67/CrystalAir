-- Place in ServerScriptService. Enable Game Settings > Security > Allow HTTP Requests.
-- This secret must stay in this server Script. Never put it in a LocalScript.
local HttpService = game:GetService("HttpService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local API_URL = "https://YOUR_PUBLIC_API_DOMAIN/api/roblox/verify"
local SHARED_SECRET = "USE_THE_SAME_SECRET_AS_ROBLOX_VERIFY_SECRET"

local remote = ReplicatedStorage:FindFirstChild("SubmitVerificationCode")
if not remote then
    remote = Instance.new("RemoteFunction")
    remote.Name = "SubmitVerificationCode"
    remote.Parent = ReplicatedStorage
end

local cooldown = {}
remote.OnServerInvoke = function(player, code)
    if typeof(code) ~= "string" or not string.match(code, "^%d%d%d%d%d%d$") then
        return false, "Enter the six-digit code from Discord."
    end
    local now = os.clock()
    if cooldown[player.UserId] and now - cooldown[player.UserId] < 4 then
        return false, "Please wait before trying again."
    end
    cooldown[player.UserId] = now
    local body = HttpService:JSONEncode({
        code = code, robloxId = tostring(player.UserId), robloxUsername = player.Name
    })
    local ok, response = pcall(function()
        return HttpService:RequestAsync({
            Url = API_URL, Method = "POST",
            Headers = {["Content-Type"]="application/json", ["x-aeromarket-secret"]=SHARED_SECRET},
            Body = body
        })
    end)
    if not ok then return false, "Verification service unavailable. Try again shortly." end
    local decoded = {}
    pcall(function() decoded = HttpService:JSONDecode(response.Body) end)
    if response.Success and decoded.ok then return true, "Your Roblox account is now linked." end
    return false, decoded.error or "That code is invalid or expired."
end
game:GetService("Players").PlayerRemoving:Connect(function(player) cooldown[player.UserId] = nil end)
