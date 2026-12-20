import { CatalogDataProvider } from "@/app/CatalogDataProvider";
import { ThemeProvider } from "@/app/ThemeProvider";
import { AppRouter } from "@/app/router";
import { Toaster, TooltipProvider } from "@/components/ui";

export function App() {
  return (
    <ThemeProvider>
      <CatalogDataProvider>
        <TooltipProvider delayDuration={250}>
          <AppRouter />
          <Toaster />
        </TooltipProvider>
      </CatalogDataProvider>
    </ThemeProvider>
  );
}
