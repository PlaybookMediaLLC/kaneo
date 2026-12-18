import { describeRouteContract } from "@/quills/test/contracts";
import { Route } from "./index";
describeRouteContract({
  Route,
  validSearch: {
    compose: true,
    to: "ada@example.test",
    subject: "Hello",
    body: "Update",
    status: "snoozed",
    savedView: "view_1",
    q: "export",
    new: true,
  },
});
