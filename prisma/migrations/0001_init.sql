-- CreateTable
CREATE TABLE "Location" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Room" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "locationId" TEXT NOT NULL,
    "roomNumber" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "maxCapacity" INTEGER NOT NULL,
    "basePricePen" REAL NOT NULL,
    "amenities" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'AVAILABLE',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Room_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Reservation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "checkIn" TEXT NOT NULL,
    "checkOut" TEXT NOT NULL,
    "nights" INTEGER NOT NULL,
    "adultsCount" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CONFIRMED',
    "holderFirstName" TEXT NOT NULL,
    "holderLastName" TEXT NOT NULL,
    "holderEmail" TEXT NOT NULL,
    "holderPhone" TEXT NOT NULL,
    "holderDocType" TEXT NOT NULL,
    "holderDocNumber" TEXT NOT NULL,
    "holderNationality" TEXT NOT NULL,
    "holderBirthDate" TEXT NOT NULL,
    "taxStatus" TEXT NOT NULL,
    "notEnteredPeruYet" BOOLEAN NOT NULL DEFAULT false,
    "peruEntryDate" TEXT,
    "tamCode" TEXT,
    "daysInPeru" INTEGER,
    "igvExempt" BOOLEAN NOT NULL DEFAULT false,
    "taxExemptionStatus" TEXT NOT NULL DEFAULT 'NOT_APPLICABLE',
    "voucherType" TEXT NOT NULL,
    "voucherNumber" TEXT,
    "boletaMode" TEXT NOT NULL DEFAULT 'CON_DOCUMENTO',
    "ruc" TEXT,
    "businessName" TEXT,
    "fiscalAddress" TEXT,
    "addonAirportTransfer" BOOLEAN NOT NULL DEFAULT false,
    "addonLateCheckout" BOOLEAN NOT NULL DEFAULT false,
    "promoCode" TEXT,
    "discountRate" REAL NOT NULL DEFAULT 0,
    "pricePerNightPen" REAL NOT NULL,
    "lodgingGrossPen" REAL NOT NULL,
    "discountAmountPen" REAL NOT NULL,
    "lodgingSubtotalPen" REAL NOT NULL,
    "lodgingIgvPen" REAL NOT NULL,
    "addonsSubtotalPen" REAL NOT NULL,
    "addonsIgvPen" REAL NOT NULL,
    "totalSubtotalPen" REAL NOT NULL,
    "totalIgvPen" REAL NOT NULL,
    "totalAmountPen" REAL NOT NULL,
    "amountPaidPen" REAL NOT NULL,
    "pendingBalancePen" REAL NOT NULL DEFAULT 0,
    "exchangeRateUsed" REAL NOT NULL DEFAULT 3.75,
    "selectedCurrency" TEXT NOT NULL DEFAULT 'PEN',
    "paymentMethod" TEXT NOT NULL,
    "paymentReference" TEXT NOT NULL,
    "acceptedTermsAndPrivacy" BOOLEAN NOT NULL DEFAULT true,
    "idVerifiedAllAdults" BOOLEAN NOT NULL DEFAULT false,
    "idVerifiedAt" DATETIME,
    "tamVerified" BOOLEAN NOT NULL DEFAULT false,
    "tamVerifiedAt" DATETIME,
    "reliquidatedAt" DATETIME,
    "reliquidationNote" TEXT,
    "checkedInAt" DATETIME,
    "checkedOutAt" DATETIME,
    "cancelledAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Reservation_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Guest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "reservationId" TEXT NOT NULL,
    "isHolder" BOOLEAN NOT NULL DEFAULT false,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "docType" TEXT NOT NULL,
    "docNumber" TEXT NOT NULL,
    "nationality" TEXT NOT NULL,
    "birthDate" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Guest_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "Reservation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Complaint" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "locationName" TEXT NOT NULL,
    "reservationCode" TEXT,
    "fullName" TEXT NOT NULL,
    "docType" TEXT NOT NULL,
    "docNumber" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "request" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDIENTE',
    "responseNote" TEXT,
    "filedDate" TEXT NOT NULL,
    "deadlineDate" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "StaffUser" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'RECEPCION',
    "passwordHash" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "Location_slug_key" ON "Location"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Room_locationId_roomNumber_key" ON "Room"("locationId", "roomNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Reservation_code_key" ON "Reservation"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Complaint_code_key" ON "Complaint"("code");

-- CreateIndex
CREATE UNIQUE INDEX "StaffUser_email_key" ON "StaffUser"("email");

