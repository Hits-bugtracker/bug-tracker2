FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY BugTracker.Api/BugTracker.Api.csproj BugTracker.Api/
RUN dotnet restore BugTracker.Api/BugTracker.Api.csproj
COPY BugTracker.Api/ BugTracker.Api/
RUN dotnet publish BugTracker.Api/BugTracker.Api.csproj -c Release -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0.16
WORKDIR /app
COPY --from=build /app/publish .
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "BugTracker.Api.dll"]
