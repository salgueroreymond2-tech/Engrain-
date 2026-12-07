const { decodeVinWithVpic } = require("../dist/modules/external-data/vpic-vin");

decodeVinWithVpic("5UXWX7C5*BA", 2011)
  .then((result) => {
    console.log(JSON.stringify({
      liveProviderCall: true,
      provider: "NHTSA vPIC",
      sample: "Official partial VIN example from NHTSA API documentation",
      requestedModelYear: 2011,
      ...result
    }, null, 2));
    if (result.status === "NO_DATA") process.exitCode = 2;
  })
  .catch((error) => {
    const code = error instanceof Error ? error.message : "NHTSA_UNAVAILABLE";
    console.error(JSON.stringify({ liveProviderCall: false, provider: "NHTSA vPIC", errorCode: code }));
    process.exitCode = 1;
  });
